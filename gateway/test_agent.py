import struct
import tempfile
import time
import unittest
from pathlib import Path

from agent import Ledger, Betaflight, Mavlink, decode_msp, execute_once, msp_request, validate_server
from types import SimpleNamespace


class Adapter:
    def __init__(self, fail=False):
        self.calls = 0
        self.fail = fail

    def execute(self, action, expiry):
        self.calls += 1
        if self.fail:
            raise OSError("Controller disconnected")
        return "accepted", "Controller acknowledged"


class GatewayTests(unittest.TestCase):
    def test_mavlink_uses_mode_requests_and_matching_controller_ack(self):
        class Message:
            command = 176
            result = 0
            target_system = 245
            target_component = 191
            def __init__(self, source):
                self.source = source
            def get_type(self):
                return "COMMAND_ACK"
            def get_srcSystem(self):
                return self.source
            def get_srcComponent(self):
                return 1
        for firmware in ("ardupilot", "px4"):
            with self.subTest(firmware=firmware):
                adapter = object.__new__(Mavlink)
                adapter.firmware = firmware
                adapter.target = (1, 1)
                adapter.enabled = True
                adapter.messages = {"HEARTBEAT": (time.time(), object())}
                adapter.util = SimpleNamespace(mavlink=SimpleNamespace(MAV_CMD_DO_SET_MODE=176, MAV_RESULT_ACCEPTED=0, MAV_RESULT_IN_PROGRESS=5))
                modes, acks = [], [Message(99), Message(1)]
                def receive(blocking=False, **kwargs):
                    return acks.pop(0) if blocking and acks else None
                adapter.link = SimpleNamespace(mode_mapping=lambda: {"LOITER": 5, "RTL": 6, "LAND": 9}, set_mode=modes.append, recv_match=receive)
                adapter.maintain = lambda: None
                adapter.record = lambda message: None
                self.assertEqual(adapter.capabilities(), ["hold", "rtl", "land"])
                result, _ = adapter.execute("rtl", time.time() * 1000 + 10000)
                self.assertEqual(result, "accepted")
                self.assertEqual(modes, ["RTL"])
                self.assertEqual(len(acks), 0)
                result, _ = adapter.execute("land", 0)
                self.assertEqual(result, "rejected")
                self.assertEqual(modes, ["RTL"])
                adapter.enabled = False
                self.assertEqual(adapter.capabilities(), [])

    def test_https_required_and_credentials_cannot_redirect(self):
        self.assertEqual(validate_server("https://fleet.example.com/"), "https://fleet.example.com")
        self.assertEqual(validate_server("http://localhost:3000", True), "http://localhost:3000")
        for server in ("http://fleet.example.com", "http://192.168.1.5", "https://user:password@fleet.example.com", "https://fleet.example.com/path", "https://fleet.example.com?token=secret", ""):
            with self.assertRaises(ValueError):
                validate_server(server, True)

    def test_msp_snapshot_decodes_units_signed_coordinates_and_arming(self):
        status = struct.pack("<HHHI", 1000, 0, 3, 2)
        analog = struct.pack("<BHHhH", 154, 120, 300, 200, 1542)
        gps = struct.pack("<BBiiHHH", 1, 12, 407000000, -739000000, 30, 250, 900)
        result = decode_msp(analog, gps, struct.pack("<i", -250), struct.pack("<hhh", 0, 0, -90), status, bytes((1, 0)))
        self.assertAlmostEqual(result["voltage"], 15.42)
        self.assertEqual(result["armed"], True)
        self.assertEqual(result["latitude"], 40.7)
        self.assertEqual(result["longitude"], -73.9)
        self.assertEqual(result["groundSpeedMps"], 2.5)
        self.assertEqual(result["altitudeM"], -2.5)
        self.assertEqual(result["headingDeg"], 270)
        self.assertNotIn("batteryPercent", result)
        self.assertIsNone(decode_msp(None, None, None, None, None, None))

    def test_msp_parser_requires_matching_command_and_checksum(self):
        payload = b"\x01\x02\x03"
        header = bytes((len(payload), 110))
        checksum = 0
        for byte in header + payload:
            checksum ^= byte
        class Serial:
            def __init__(self):
                bad = b"$M>" + header + payload + bytes((checksum ^ 1,))
                self.buffer = bytearray(bad + b"$M>" + header + payload + bytes((checksum,)))
            @property
            def in_waiting(self):
                return 1
            def reset_input_buffer(self):
                pass
            def write(self, packet):
                assert packet == msp_request(110)
            def read(self, count):
                result = bytes(self.buffer[:count])
                del self.buffer[:count]
                return result
        adapter = object.__new__(Betaflight)
        adapter.serial = Serial()
        self.assertEqual(adapter.query(110), payload)
        self.assertEqual(adapter.capabilities(), [])

    def test_commands_are_durable_deduplicated_and_not_retried_after_restart(self):
        with tempfile.TemporaryDirectory() as directory:
            filename = str(Path(directory) / "ledger.sqlite")
            ledger = Ledger(filename)
            adapter = Adapter()
            command = {"id": "command-one", "action": "rtl", "expires_at": time.time() * 1000 + 10000}
            execute_once(adapter, ledger, command)
            execute_once(adapter, ledger, command)
            self.assertEqual(adapter.calls, 1)
            self.assertEqual(ledger.pending()[0]["status"], "accepted")
            ledger.db.close()
            restarted = Ledger(filename)
            execute_once(adapter, restarted, command)
            self.assertEqual(adapter.calls, 1)
            acknowledgements = restarted.pending()
            restarted.reported(acknowledgements)
            self.assertEqual(restarted.pending(), [])
            restarted.db.close()

    def test_expired_commands_never_reach_controller_and_failures_are_unknown(self):
        with tempfile.TemporaryDirectory() as directory:
            ledger = Ledger(str(Path(directory) / "ledger.sqlite"))
            adapter = Adapter(fail=True)
            execute_once(adapter, ledger, {"id": "expired", "action": "land", "expires_at": 0})
            self.assertEqual(adapter.calls, 0)
            self.assertEqual(ledger.pending()[0]["status"], "rejected")
            with self.assertLogs("doobie.gateway", level="ERROR"):
                execute_once(adapter, ledger, {"id": "lost", "action": "land", "expires_at": time.time() * 1000 + 10000})
            self.assertEqual(adapter.calls, 1)
            self.assertEqual(next(ack for ack in ledger.pending() if ack["id"] == "lost")["status"], "unknown")
            execute_once(adapter, ledger, {"id": "lost", "action": "land", "expires_at": time.time() * 1000 + 10000})
            self.assertEqual(adapter.calls, 1)
            ledger.db.close()


if __name__ == "__main__":
    unittest.main()
