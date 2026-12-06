# Doobie onboard gateway

The fleet dashboard supports three adapters over an onboard internet connection:

| Firmware | Local interface | Implemented operations |
| --- | --- | --- |
| Betaflight | MSP v1 over serial | Battery voltage, GPS, altitude, heading, arming state |
| ArduPilot Copter | MAVLink over serial or local UDP | Telemetry, hold (LOITER), return home (RTL), land (LAND) |
| PX4 multirotor | MAVLink over serial or local UDP | Telemetry, hold (LOITER), return home (RTL), land (LAND) |

Betaflight flight commands are **not implemented**. Its adapter only requests
telemetry; it never sends RC overrides or motor writes. Battery percentage is not
estimated from voltage. Unavailable fields remain blank.

The onboard computer needs Python 3.10+, a local connection to the controller,
and internet access. The flight controller alone cannot run this agent. All
internet traffic is outbound HTTPS; do not expose a MAVLink UDP port publicly.

## Server setup

Use Node.js 24+ and a persistent writable local disk. Run one application host;
workers on that host use SQLite transactions and WAL. An ephemeral/serverless
filesystem or a shared network filesystem is not a supported fleet database.

1. Set `APP_URL` to the exact public HTTPS origin, including any nondefault port.
2. Generate a random setup token:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
   ```

3. Set it as `FLEET_SETUP_TOKEN`, build, and start the application. Visit `/login`
   and enter this token with the first administrator's name, email, and password.
   Passwords require 12–128 characters and are stored using salted scrypt.
4. Remove the setup token from server configuration after account creation.
   Further accounts use administrator-created, single-use invitations, valid for
   24 hours. The administrator shares each private invitation directly; the app
   does not send email automatically.
5. Register each aircraft from `/dashboard`, choose its firmware and owner, and
   save the gateway token shown once. Only a token hash is retained on the server.

Pilots can view and control their own aircraft. Administrators can view the whole
fleet and assign new aircraft to any member. Fleet sessions are separate from the
old backer rewards sessions. The backer page moved to `/backer-dashboard`.
Sessions expire after 12 hours, logout revokes them, and login attempts are
throttled in SQLite. Password reset and account removal are not yet implemented;
administrators must provision invitations carefully. No public signup is enabled.

`FLEET_DATABASE_PATH` optionally selects an absolute database filename. Otherwise
the app uses `.fleet/fleet.sqlite`. Back up the SQLite database using SQLite's
backup facilities or stop all writers before copying the database and WAL files.
It contains account records, session hashes, aircraft records, command history,
and audit events. Operational pages do not load marketing analytics.

## Onboard installation

Copy the `gateway` directory onto the onboard computer, then:

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r gateway/requirements.txt
```

Set private environment variables, preferably in a service environment file:

```sh
export DOOBIE_SERVER_URL=https://your-fleet.example.com
export DOOBIE_GATEWAY_TOKEN=YOUR_ONE_TIME_AIRCRAFT_KEY
```

Choose the registered firmware and actual local device/baud rate:

```sh
# Betaflight: enable MSP on the dedicated serial port in your firmware configuration.
python gateway/agent.py --firmware betaflight --device /dev/ttyACM0 --baud 115200

# Pixhawk running ArduPilot Copter: enable MAVLink on the companion serial port.
python gateway/agent.py --firmware ardupilot --device /dev/ttyAMA0 --baud 57600

# Pixhawk running PX4: configure the local companion MAVLink link.
python gateway/agent.py --firmware px4 --device /dev/ttyACM0 --baud 115200

# Local simulator/forwarder example; this is not an internet-facing endpoint.
python gateway/agent.py --firmware px4 --device udpin:127.0.0.1:14550
```

The agent validates the MAVLink autopilot and multirotor vehicle type before
advertising commands. MAVLink telemetry fields are requested at 2 Hz, and a
controller heartbeat must be newer than five seconds. The dashboard polls the
server every two seconds. A gateway is offline after 15 seconds without a
successful exchange. A working internet link with no fresh controller data is
displayed separately.

For loopback-only development, the agent accepts `http://localhost:PORT` with
`--allow-local-http`. Other HTTP origins and HTTP redirects are rejected.
Synchronize server and onboard clocks; timestamp differences greater than five
seconds prevent command execution. Configure your platform service manager to
restart the agent on failure. Run one agent per aircraft key.

## Command behavior

Telemetry works by default. ArduPilot/PX4 flight commands require **both**
`FLEET_ENABLE_COMMANDS=true` on the server and `--enable-commands` on the agent.
Enable them after validating your exact firmware, vehicle configuration, and
local controller link. Keep the controller's own failsafe behavior configured;
this dashboard is a supervisory command interface, not a continuous RC link.

The dashboard offers only modes available in the selected MAVLink controller's
mode mapping. It sends a mode request and waits for a matching `COMMAND_ACK` from
the target controller. It does not arm, disarm, take off, upload missions, or send
joystick/RC overrides.

Commands expire after ten seconds, one command can be in flight per drone, and
dispatch is at most once. User retries use an idempotency key. The onboard agent
records command IDs durably **before** writing to the controller, preventing
execution again after a restart. Its receipt database defaults to
`~/.local/state/doobie-gateway/commands.sqlite`; use `--state` for another persistent
location. Do not delete this database to retry an uncertain command.

| Result | Meaning |
| --- | --- |
| Queued | Waiting briefly for the next authenticated gateway exchange |
| Dispatched | Returned to the gateway once; not yet acknowledged |
| Acknowledged | The controller accepted the request; maneuver completion is not proven |
| Rejected | The controller/agent rejected the request |
| Expired | The request was not dispatched before its deadline |
| Unknown | Delivery or controller result is uncertain; the request is not replayed |

The agent waits up to five seconds for a controller ACK. The server marks a
dispatched request unknown after 30 seconds. Late ACKs do not overwrite terminal
results. Replacing the gateway key immediately invalidates the old key, clears
live connection state, expires queued commands, and marks dispatched commands
unknown.

## Verification and limits

```sh
npm test
npm run lint
npm run typecheck
npm run build
python -m unittest discover -s gateway -p test_agent.py -v
```

Automated tests cover accounts, invitation replay/expiry, ownership isolation,
token revocation, stale telemetry, command expiry/deduplication, MSP units and
checksums, durable onboard receipts, and lost acknowledgements. No physical
controller, serial wiring, RF link, or real flight has been validated in this
workspace. Verify the adapters with your simulator and exact firmware before
enabling aircraft commands. The implementation targets multirotor mode controls;
fixed-wing, rover, and continuous manual control are not implemented.

Protocol references:

- [Betaflight MSP reference](https://betaflight.com/docs/development/MSP-Protocol-Reference-Dev)
- [ArduPilot MAVLink interface](https://ardupilot.org/dev/docs/mavlink-commands.html)
- [PX4 MAVLink messaging](https://docs.px4.io/main/en/mavlink/index)
- [MAVLink command acknowledgements](https://mavlink.io/en/services/command.html)
