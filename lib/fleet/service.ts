import { randomUUID } from "node:crypto";
import { database, transaction, audit } from "./db.ts";
import { digest, newToken, text, emailAddress, hashPassword, checkPassword, sameSecret, FleetError, SESSION_AGE, rateLimit } from "./security.ts";
import { ACTIONS, FIRMWARES } from "./types.ts";
import type { User, Role, Firmware, Telemetry, Drone, Action, Command, FleetState } from "./types.ts";

type UserRow = User & { password_hash: string };
type DroneRow = Omit<Drone, "online" | "controllerOnline" | "telemetry" | "capabilities"> & { telemetry: string | null; capabilities: string };
const userColumns = "id,email,name,role";
const droneQuery = "SELECT d.*, u.name AS owner_name FROM drones d JOIN users u ON u.id=d.owner_id";

export function setupRequired() {
  return Number(database().prepare("SELECT count(*) AS count FROM users").get()!.count) === 0;
}

function createSession(user: User) {
  const token = newToken();
  database().prepare("DELETE FROM sessions WHERE expires_at < ?").run(Date.now());
  database().prepare("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)").run(digest(token), user.id, Date.now() + SESSION_AGE * 1000);
  audit(user.id, "session.created");
  return { user: { id: user.id, email: user.email, name: user.name, role: user.role }, token };
}

export function currentUser(token: string | undefined): User | null {
  if (!token) return null;
  const user = database().prepare(`SELECT u.${userColumns.split(",").join(",u.")} FROM users u JOIN sessions s ON s.user_id=u.id
    WHERE s.token_hash=? AND s.expires_at>?`).get(digest(token), Date.now()) as User | undefined;
  return user ? { ...user } : null;
}

export async function setupAccount(input: Record<string, unknown>) {
  rateLimit("setup", 10);
  const configured = process.env.FLEET_SETUP_TOKEN;
  if (!configured || configured.length < 32) throw new FleetError("Set FLEET_SETUP_TOKEN on the server before creating the first administrator.", 503);
  if (typeof input.setupToken !== "string" || !sameSecret(input.setupToken, configured)) throw new FleetError("Invalid setup token.", 403);
  const email = emailAddress(input.email);
  const name = text(input.name, "Name", 80);
  const password = await hashPassword(input.password);
  return transaction(() => {
    if (!setupRequired()) throw new FleetError("Setup is already complete.", 409);
    const user: User = { id: randomUUID(), email, name, role: "admin" };
    database().prepare("INSERT INTO users(id,email,name,role,password_hash,created_at) VALUES(?,?,?,?,?,?)").run(user.id, email, name, user.role, password, Date.now());
    audit(user.id, "administrator.created", user.id);
    return createSession(user);
  });
}

export async function login(input: Record<string, unknown>) {
  const email = emailAddress(input.email);
  rateLimit(`login:${email}`, 10);
  rateLimit("login:global", 100);
  const user = database().prepare("SELECT * FROM users WHERE email=?").get(email) as UserRow | undefined;
  // An absent account still incurs password verification work.
  const dummy = "00000000000000000000000000000000:" + "00".repeat(64);
  const matches = await checkPassword(input.password, user?.password_hash || dummy);
  if (!user || !matches) throw new FleetError("Email or password is incorrect.", 401);
  return createSession(user);
}

export function logout(token: string | undefined) {
  if (token) database().prepare("DELETE FROM sessions WHERE token_hash=?").run(digest(token));
}

export function requireAdmin(user: User) {
  if (user.role !== "admin") throw new FleetError("Administrator access required.", 403);
}

export function inviteUser(user: User, input: Record<string, unknown>) {
  requireAdmin(user);
  rateLimit(`invites:${user.id}`, 30, 60 * 60 * 1000);
  const email = emailAddress(input.email);
  const role: Role = input.role === "admin" ? "admin" : "pilot";
  if (database().prepare("SELECT id FROM users WHERE email=?").get(email)) throw new FleetError("An account already exists for that email.", 409);
  const token = newToken();
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  transaction(() => {
    database().prepare("DELETE FROM invites WHERE email=? OR expires_at<?").run(email, Date.now());
    database().prepare("INSERT INTO invites(token_hash,email,role,expires_at) VALUES(?,?,?,?)").run(digest(token), email, role, expiresAt);
    audit(user.id, "user.invited", email);
  });
  return { token, expiresAt };
}

export async function acceptInvite(input: Record<string, unknown>) {
  rateLimit("accept-invite", 30);
  const token = text(input.token, "Invitation", 100);
  const name = text(input.name, "Name", 80);
  const password = await hashPassword(input.password);
  return transaction(() => {
    const invite = database().prepare("SELECT * FROM invites WHERE token_hash=? AND used=0 AND expires_at>?").get(digest(token), Date.now());
    if (!invite) throw new FleetError("This invitation is invalid or has expired.", 410);
    if (database().prepare("SELECT id FROM users WHERE email=?").get(invite.email)) throw new FleetError("This account already exists.", 409);
    const user: User = { id: randomUUID(), email: String(invite.email), name, role: invite.role as Role };
    database().prepare("INSERT INTO users(id,email,name,role,password_hash,created_at) VALUES(?,?,?,?,?,?)").run(user.id, user.email, name, user.role, password, Date.now());
    database().prepare("UPDATE invites SET used=1 WHERE token_hash=?").run(digest(token));
    audit(user.id, "invitation.accepted", user.id);
    return createSession(user);
  });
}

function presentDrone(row: DroneRow): Drone {
  const telemetry = row.telemetry ? JSON.parse(row.telemetry) as Telemetry : null;
  const online = row.last_seen !== null && Date.now() - row.last_seen < 15000;
  // A working cellular link is distinct from a working flight-controller link.
  const controllerOnline = online && telemetry !== null && Date.now() - telemetry.capturedAt < 15000;
  return { id: row.id, name: row.name, firmware: row.firmware, owner_id: row.owner_id, owner_name: row.owner_name,
    last_seen: row.last_seen, telemetry, online, controllerOnline, capabilities: JSON.parse(row.capabilities) };
}

function authorizedDrone(user: User, id: string): DroneRow {
  const row = database().prepare(`${droneQuery} WHERE d.id=? AND (d.owner_id=? OR ?='admin')`).get(id, user.id, user.role) as DroneRow | undefined;
  if (!row) throw new FleetError("Drone not found.", 404);
  return row;
}

function expireCommands() {
  database().prepare("UPDATE commands SET status='expired', detail='Expired before delivery' WHERE status='queued' AND expires_at<=?").run(Date.now());
  database().prepare("UPDATE commands SET status='unknown', detail='No controller acknowledgement received' WHERE status='dispatched' AND dispatched_at<?").run(Date.now() - 30000);
}

export function fleetState(user: User): FleetState {
  expireCommands();
  const drones = database().prepare(`${droneQuery} WHERE d.owner_id=? OR ?='admin' ORDER BY d.created_at DESC`).all(user.id, user.role) as DroneRow[];
  const commands = database().prepare(`SELECT c.*, d.name AS drone_name, u.name AS actor_name FROM commands c
    JOIN drones d ON d.id=c.drone_id JOIN users u ON u.id=c.actor_id
    WHERE d.owner_id=? OR ?='admin' ORDER BY c.created_at DESC LIMIT 60`).all(user.id, user.role) as Command[];
  const users = user.role === "admin" ? database().prepare(`SELECT ${userColumns} FROM users ORDER BY name`).all() as User[] : [];
  return { user: { ...user }, drones: drones.map(presentDrone), commands: commands.map(command => ({ ...command })), users: users.map(member => ({ ...member })), commandsEnabled: process.env.FLEET_ENABLE_COMMANDS === "true", serverTime: Date.now() };
}

export function registerDrone(user: User, input: Record<string, unknown>) {
  rateLimit(`register:${user.id}`, 30, 60 * 60 * 1000);
  const name = text(input.name, "Drone name", 80);
  if (!FIRMWARES.includes(input.firmware as Firmware)) throw new FleetError("Choose Betaflight, ArduPilot, or PX4.");
  const owner = user.role === "admin" && typeof input.ownerId === "string" ? input.ownerId : user.id;
  if (!database().prepare("SELECT id FROM users WHERE id=?").get(owner)) throw new FleetError("Owner not found.");
  const token = newToken();
  const id = randomUUID();
  transaction(() => {
    database().prepare("INSERT INTO drones(id,name,firmware,owner_id,token_hash,created_at) VALUES(?,?,?,?,?,?)").run(id, name, input.firmware as string, owner, digest(token), Date.now());
    audit(user.id, "drone.registered", id);
  });
  return { id, token };
}

export function rotateDroneToken(user: User, id: string) {
  const token = newToken();
  transaction(() => {
    authorizedDrone(user, id);
    database().prepare("UPDATE drones SET token_hash=?,last_seen=NULL,telemetry=NULL,capabilities='[]' WHERE id=?").run(digest(token), id);
    database().prepare("UPDATE commands SET status='expired',detail='Gateway key rotated' WHERE drone_id=? AND status='queued'").run(id);
    database().prepare("UPDATE commands SET status='unknown',detail='Gateway key rotated before acknowledgement' WHERE drone_id=? AND status='dispatched'").run(id);
    audit(user.id, "drone.key_rotated", id);
  });
  return { id, token };
}

export function queueCommand(user: User, id: string, input: Record<string, unknown>) {
  if (!ACTIONS.includes(input.action as Action)) throw new FleetError("Unsupported command.");
  const requestId = text(input.requestId, "Request ID", 100);
  return transaction(() => {
    const row = authorizedDrone(user, id);
    const existing = database().prepare("SELECT * FROM commands WHERE drone_id=? AND request_id=?").get(id, requestId);
    if (existing) {
      if (existing.action !== input.action || existing.actor_id !== user.id) throw new FleetError("Request ID already used.", 409);
      return existing;
    }
    if (process.env.FLEET_ENABLE_COMMANDS !== "true") throw new FleetError("Flight commands are disabled on this server.", 409);
    const drone = presentDrone(row);
    if (!drone.controllerOnline) throw new FleetError("Fresh flight-controller telemetry is required.", 409);
    if (drone.firmware === "betaflight" || !drone.capabilities.includes(input.action as Action)) throw new FleetError("This drone does not support that command.", 409);
    expireCommands();
    if (database().prepare("SELECT id FROM commands WHERE drone_id=? AND status IN ('queued','dispatched')").get(id)) throw new FleetError("Wait for the current command acknowledgement.", 409);
    const commandId = randomUUID();
    const now = Date.now();
    database().prepare("INSERT INTO commands(id,drone_id,actor_id,action,status,request_id,created_at,expires_at) VALUES(?,?,?,?,'queued',?,?,?)").run(commandId, id, user.id, input.action as string, requestId, now, now + 10000);
    audit(user.id, `command.${input.action}`, id);
    return database().prepare("SELECT * FROM commands WHERE id=?").get(commandId)!;
  });
}

function numberOrNull(value: unknown, min: number, max: number) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) throw new FleetError("Invalid telemetry value.");
  return value;
}

export function validateTelemetry(value: unknown): Telemetry | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "object" || Array.isArray(value)) throw new FleetError("Invalid telemetry.");
  const t = value as Record<string, unknown>;
  const capturedAt = numberOrNull(t.capturedAt, Date.now() - 60000, Date.now() + 5000);
  if (!capturedAt) throw new FleetError("A recent controller timestamp is required.");
  if (t.armed !== null && t.armed !== undefined && typeof t.armed !== "boolean") throw new FleetError("Invalid armed state.");
  const latitude = numberOrNull(t.latitude, -90, 90);
  const longitude = numberOrNull(t.longitude, -180, 180);
  if ((latitude === null) !== (longitude === null)) throw new FleetError("Both position coordinates are required.");
  return { capturedAt, latitude, longitude, batteryPercent: numberOrNull(t.batteryPercent, 0, 100), voltage: numberOrNull(t.voltage, 0, 200),
    altitudeM: numberOrNull(t.altitudeM, -1000, 50000), groundSpeedMps: numberOrNull(t.groundSpeedMps, 0, 500),
    headingDeg: numberOrNull(t.headingDeg, 0, 360), satellites: numberOrNull(t.satellites, 0, 255),
    armed: typeof t.armed === "boolean" ? t.armed : null, mode: typeof t.mode === "string" ? t.mode.slice(0, 48) : "Unknown" };
}

export function gatewayExchange(token: string, input: Record<string, unknown>) {
  const telemetry = validateTelemetry(input.telemetry);
  if (!Array.isArray(input.capabilities) || input.capabilities.some(a => !ACTIONS.includes(a))) throw new FleetError("Invalid gateway capabilities.");
  const acknowledgements = input.acknowledgements ?? [];
  if (!Array.isArray(acknowledgements) || acknowledgements.length > 10) throw new FleetError("Invalid acknowledgements.");
  return transaction(() => {
    const db = database();
    const row = db.prepare(`${droneQuery} WHERE d.token_hash=?`).get(digest(token)) as DroneRow | undefined;
    if (!row) throw new FleetError("Invalid gateway credentials.", 401);
    if (input.firmware !== row.firmware) throw new FleetError("Gateway firmware does not match the registered drone.", 409);
    const capabilities: Action[] = row.firmware === "betaflight" ? [] : input.capabilities as Action[];
    db.prepare("UPDATE drones SET last_seen=?,telemetry=?,capabilities=? WHERE id=?").run(Date.now(), telemetry ? JSON.stringify(telemetry) : null, JSON.stringify(capabilities), row.id);
    for (const ack of acknowledgements) {
      if (!ack || typeof ack.id !== "string" || !["accepted", "rejected", "unknown"].includes(ack.status)) throw new FleetError("Invalid acknowledgement.");
      const result = db.prepare("UPDATE commands SET status=?,detail=? WHERE id=? AND drone_id=? AND status='dispatched'")
        .run(ack.status, typeof ack.detail === "string" ? ack.detail.slice(0, 240) : "", ack.id, row.id);
      if (result.changes) audit(null, `command.${ack.status}`, ack.id);
    }
    expireCommands();
    const fresh = telemetry !== null && Date.now() - telemetry.capturedAt < 15000;
    let command = null;
    if (fresh && process.env.FLEET_ENABLE_COMMANDS === "true" && row.firmware !== "betaflight") {
      const next = db.prepare("SELECT id,action,expires_at FROM commands WHERE drone_id=? AND status='queued' AND expires_at>? ORDER BY created_at LIMIT 1").get(row.id, Date.now());
      if (next && capabilities.includes(next.action as Action)) {
        db.prepare("UPDATE commands SET status='dispatched',dispatched_at=? WHERE id=? AND status='queued'").run(Date.now(), next.id);
        audit(null, "command.dispatched", String(next.id));
        command = next;
      }
    }
    return { droneId: row.id, command, serverTime: Date.now(), pollAfterMs: 2000 };
  });
}
