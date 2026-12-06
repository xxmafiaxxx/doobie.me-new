#!/usr/bin/env python3
"""Outbound HTTPS gateway for Betaflight MSP and Pixhawk MAVLink controllers.

No simulated telemetry. Commands are opt-in, expire, and are never retried.
See gateway/README.md for installation and controller configuration.
"""
import argparse
import json
import logging
import os
from pathlib import Path
import sqlite3
import struct
import time
from urllib import request, parse, error

LOG = logging.getLogger("doobie.gateway")
MODES = {"hold": "LOITER", "rtl": "RTL", "land": "LAND"}


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise ValueError("Gateway server must not redirect requests")


class Ledger:
    """A durable claim is written before any controller command is sent."""
    def __init__(self, filename):
        Path(filename).parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        self.db = sqlite3.connect(filename)
        self.db.execute("PRAGMA journal_mode=WAL")
        self.db.execute("CREATE TABLE IF NOT EXISTS commands(id TEXT PRIMARY KEY, status TEXT, detail TEXT, reported INTEGER DEFAULT 0)")
        self.db.commit()

    def claim(self, command_id):
        try:
            self.db.execute("INSERT INTO commands(id,status,detail) VALUES(?,'unknown','Agent restarted or command result unavailable')", (command_id,))
            self.db.commit()
            return True
        except sqlite3.IntegrityError:
            return False

    def finish(self, command_id, status, detail):
        self.db.execute("UPDATE commands SET status=?,detail=?,reported=0 WHERE id=?", (status, detail[:240], command_id))
        self.db.commit()

    def pending(self):
        return [dict(zip(("id", "status", "detail"), row)) for row in self.db.execute("SELECT id,status,detail FROM commands WHERE reported=0 LIMIT 10")]

    def reported(self, acknowledgements):
        self.db.executemany("UPDATE commands SET reported=1 WHERE id=?", [(ack["id"],) for ack in acknowledgements])
        self.db.commit()


def msp_request(command):
    return b"$M<" + bytes((0, command, command))


def decode_msp(analog, gps, altitude, attitude, status, box_ids):
    if status is None or len(status) < 10:
        return None
    result = {"capturedAt": int(time.time() * 1000), "mode": "MSP telemetry", "armed": None}
    flags = struct.unpack_from("<I", status, 6)[0]
    if box_ids and 0 in box_ids and box_ids.index(0) < 32:
        result["armed"] = bool(flags & (1 << box_ids.index(0)))
    if analog and len(analog) >= 7:
        # The extended field has 0.01V resolution; the legacy field has 0.1V.
        result["voltage"] = struct.unpack_from("<H", analog, 7)[0] / 100 if len(analog) >= 9 else analog[0] / 10
    if altitude and len(altitude) >= 4:
        result["altitudeM"] = struct.unpack_from("<i", altitude)[0] / 100
    if attitude and len(attitude) >= 6:
        result["headingDeg"] = struct.unpack_from("<h", attitude, 4)[0] % 360
    if gps and len(gps) >= 16:
        result["satellites"] = gps[1]
        if gps[0] > 0:
            result["latitude"], result["longitude"] = [v / 1e7 for v in struct.unpack_from("<ii", gps, 2)]
            result["groundSpeedMps"] = struct.unpack_from("<H", gps, 12)[0] / 100
    return result


class Betaflight:
    def __init__(self, device, baud, enabled=False):
        import serial
        self.serial = serial.Serial(device, baud, timeout=0.05, write_timeout=0.5)

    def query(self, command):
        self.serial.reset_input_buffer()
        self.serial.write(msp_request(command))
        deadline = time.monotonic() + 0.35
        buffer = bytearray()
        while time.monotonic() < deadline:
            buffer.extend(self.serial.read(max(1, self.serial.in_waiting)))
            start = buffer.find(b"$M>")
            if start < 0:
                if len(buffer) > 1024:
                    buffer = buffer[-3:]
                continue
            if len(buffer) < start + 6:
                continue
            size, received = buffer[start + 3:start + 5]
            end = start + size + 6
            if len(buffer) < end:
                continue
            checksum = 0
            for byte in buffer[start + 3:end - 1]:
                checksum ^= byte
            payload = bytes(buffer[start + 5:end - 1])
            valid = checksum == buffer[end - 1] and received == command
            del buffer[:end]
            if valid:
                return payload
        return None

    def telemetry(self):
        analog, gps, altitude, attitude, boxes = [self.query(code) for code in (110, 106, 109, 108, 119)]
        status = self.query(101)
        return decode_msp(analog, gps, altitude, attitude, status, boxes)

    def capabilities(self):
        return []

    def execute(self, action, expires_at):
        return "rejected", "Betaflight adapter supports telemetry only"

    def close(self):
        self.serial.close()


class Mavlink:
    def __init__(self, device, baud, firmware, enabled=False):
        os.environ.setdefault("MAVLINK20", "1")
        from pymavlink import mavutil
        self.util = mavutil
        self.link = mavutil.mavlink_connection(device, baud=baud, source_system=245, source_component=191, autoreconnect=True)
        self.firmware = firmware
        self.enabled = enabled
        self.target = None
        self.messages = {}
        self.last_heartbeat = 0
        self.last_request = 0

    def record(self, message):
        if message.get_type() == "HEARTBEAT":
            expected = self.util.mavlink.MAV_AUTOPILOT_PX4 if self.firmware == "px4" else self.util.mavlink.MAV_AUTOPILOT_ARDUPILOTMEGA
            # Mode names below are for multirotors, not fixed-wing/rover controllers.
            multirotors = (2, 3, 4, 13, 14, 15, 29, 35)
            if message.autopilot != expected or message.type not in multirotors:
                return
            if self.target is None:
                self.target = (message.get_srcSystem(), message.get_srcComponent())
                self.link.target_system, self.link.target_component = self.target
        if self.target != (message.get_srcSystem(), message.get_srcComponent()):
            return
        self.messages[message.get_type()] = (time.time(), message)

    def fresh(self, kind, seconds=10):
        received = self.messages.get(kind)
        return received[1] if received and time.time() - received[0] < seconds else None

    def maintain(self):
        now = time.monotonic()
        if now - self.last_heartbeat > 1:
            m = self.util.mavlink
            self.link.mav.heartbeat_send(m.MAV_TYPE_ONBOARD_CONTROLLER, m.MAV_AUTOPILOT_INVALID, 0, 0, m.MAV_STATE_ACTIVE)
            self.last_heartbeat = now
        if self.target and now - self.last_request > 15:
            for message_id in (1, 24, 33):
                self.link.mav.command_long_send(*self.target, self.util.mavlink.MAV_CMD_SET_MESSAGE_INTERVAL, 0, message_id, 500000, 0, 0, 0, 0, 0)
            self.last_request = now

    def telemetry(self):
        self.maintain()
        # Bound message draining even if the serial link is saturated.
        for _ in range(500):
            message = self.link.recv_match(blocking=False)
            if message is None:
                break
            self.record(message)
        heartbeat = self.fresh("HEARTBEAT", 5)
        if heartbeat is None:
            return None
        result = {"capturedAt": int(self.messages["HEARTBEAT"][0] * 1000), "armed": bool(heartbeat.base_mode & self.util.mavlink.MAV_MODE_FLAG_SAFETY_ARMED), "mode": self.util.mode_string_v10(heartbeat)}
        status = self.fresh("SYS_STATUS")
        if status:
            if 0 <= status.battery_remaining <= 100:
                result["batteryPercent"] = status.battery_remaining
            if status.voltage_battery != 65535:
                result["voltage"] = status.voltage_battery / 1000
        gps = self.fresh("GPS_RAW_INT")
        if gps and gps.satellites_visible != 255:
            result["satellites"] = gps.satellites_visible
        position = self.fresh("GLOBAL_POSITION_INT")
        if position:
            result["altitudeM"] = position.relative_alt / 1000
            result["groundSpeedMps"] = (position.vx ** 2 + position.vy ** 2) ** 0.5 / 100
            if position.hdg != 65535:
                result["headingDeg"] = position.hdg / 100
            if gps and gps.fix_type >= 3:
                result["latitude"], result["longitude"] = position.lat / 1e7, position.lon / 1e7
        return result

    def capabilities(self):
        if not self.enabled or not self.fresh("HEARTBEAT", 5):
            return []
        mapping = self.link.mode_mapping() or {}
        return [action for action, mode in MODES.items() if mode in mapping]

    def execute(self, action, expires_at):
        if expires_at <= time.time() * 1000:
            return "rejected", "Command expired before execution"
        if action not in self.capabilities():
            return "rejected", "Command is disabled or controller is unavailable"
        # Drain old ACKs before sending; only a matching controller response counts.
        for _ in range(500):
            old = self.link.recv_match(blocking=False)
            if old is None:
                break
            self.record(old)
        if expires_at <= time.time() * 1000 or not self.fresh("HEARTBEAT", 5):
            return "rejected", "Command expired or controller link became stale before sending"
        self.link.set_mode(MODES[action])
        deadline = time.monotonic() + 5
        while time.monotonic() < deadline:
            self.maintain()
            message = self.link.recv_match(blocking=True, timeout=0.2)
            if message is None:
                continue
            self.record(message)
            if (message.get_type() != "COMMAND_ACK" or message.command != self.util.mavlink.MAV_CMD_DO_SET_MODE
                    or (message.get_srcSystem(), message.get_srcComponent()) != self.target):
                continue
            if getattr(message, "target_system", 0) not in (0, 245) or getattr(message, "target_component", 0) not in (0, 191):
                continue
            if message.result == self.util.mavlink.MAV_RESULT_ACCEPTED:
                return "accepted", "Flight controller acknowledged the mode request"
            if message.result != self.util.mavlink.MAV_RESULT_IN_PROGRESS:
                return "rejected", f"Flight controller rejected the request (MAV_RESULT {message.result})"
        return "unknown", "No matching controller acknowledgement; command was not retried"

    def close(self):
        self.link.close()


def validate_server(url, local_http=False):
    parsed = parse.urlsplit(url)
    if parsed.username or parsed.password or parsed.query or parsed.fragment or parsed.path not in ("", "/"):
        raise ValueError("DOOBIE_SERVER_URL must be an origin, without credentials, path, query, or fragment")
    if not parsed.hostname or (parsed.scheme != "https" and not (local_http and parsed.scheme == "http" and parsed.hostname in ("localhost", "127.0.0.1", "::1"))):
        raise ValueError("Use HTTPS; --allow-local-http permits loopback development only")
    return url.rstrip("/")


def execute_once(adapter, ledger, command):
    if not isinstance(command, dict) or not isinstance(command.get("id"), str) or len(command["id"]) > 100:
        return
    if not ledger.claim(command["id"]):
        return
    try:
        expiry = command.get("expires_at")
        if command.get("action") not in MODES or not isinstance(expiry, (int, float)) or expiry <= time.time() * 1000:
            status, detail = "rejected", "Unsupported or expired command"
        else:
            status, detail = adapter.execute(command["action"], expiry)
    except Exception:
        status, detail = "unknown", "Controller communication failed; command was not retried"
        LOG.exception("Controller command failed")
    ledger.finish(command["id"], status, detail)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--firmware", choices=("betaflight", "ardupilot", "px4"), required=True)
    parser.add_argument("--device", required=True, help="Local serial device or local MAVLink endpoint")
    parser.add_argument("--baud", type=int, default=115200)
    parser.add_argument("--enable-commands", action="store_true")
    parser.add_argument("--allow-local-http", action="store_true")
    parser.add_argument("--state", default=str(Path.home() / ".local/state/doobie-gateway/commands.sqlite"))
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    server = validate_server(os.environ.get("DOOBIE_SERVER_URL", ""), args.allow_local_http)
    token = os.environ.get("DOOBIE_GATEWAY_TOKEN", "").strip()
    if len(token) != 43:
        parser.error("Set DOOBIE_GATEWAY_TOKEN to the aircraft key shown in the dashboard")
    ledger = Ledger(args.state)
    opener = request.build_opener(NoRedirect())
    adapter = None
    try:
        while True:
            started = time.monotonic()
            telemetry, capabilities = None, []
            try:
                if adapter is None:
                    adapter = Betaflight(args.device, args.baud) if args.firmware == "betaflight" else Mavlink(args.device, args.baud, args.firmware, args.enable_commands)
                    LOG.info("Local %s adapter opened", args.firmware)
                telemetry = adapter.telemetry()
                capabilities = adapter.capabilities()
            except Exception:
                LOG.exception("Local controller unavailable")
                if adapter:
                    try:
                        adapter.close()
                    except Exception:
                        pass
                adapter = None
            acknowledgements = ledger.pending()
            payload = json.dumps({"firmware": args.firmware, "telemetry": telemetry, "capabilities": capabilities, "acknowledgements": acknowledgements}, allow_nan=False).encode()
            req = request.Request(server + "/api/fleet/gateway", data=payload, headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
            try:
                with opener.open(req, timeout=4) as response:
                    result = json.loads(response.read(16384))
                ledger.reported(acknowledgements)
                command = result.get("command")
                if command and adapter:
                    if abs(result.get("serverTime", 0) - time.time() * 1000) > 5000:
                        LOG.error("Clock differs from the server; command not executed. Synchronize clocks.")
                    else:
                        execute_once(adapter, ledger, command)
            except error.HTTPError as exc:
                LOG.error("Gateway server returned HTTP %s", exc.code)
                if exc.code in (401, 403, 409):
                    raise SystemExit("Gateway credentials or firmware were rejected; check registration and key") from None
            except (OSError, ValueError):
                LOG.warning("Internet link unavailable; reconnecting. No command will be replayed.")
            time.sleep(max(0.1, 2 - (time.monotonic() - started)))
    except KeyboardInterrupt:
        LOG.info("Gateway stopped")
    finally:
        if adapter:
            adapter.close()
        ledger.db.close()


if __name__ == "__main__":
    main()
