import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

test("fleet account, ownership, gateway and command lifecycle", async t => {
  const directory = await mkdtemp(path.join(tmpdir(), "doobie-fleet-"));
  process.env.FLEET_DATABASE_PATH = path.join(directory, "fleet.sqlite");
  process.env.FLEET_SETUP_TOKEN = "setup-token-with-at-least-thirty-two-characters";
  delete process.env.FLEET_ENABLE_COMMANDS;
  const fleet = await import("../lib/fleet/service.ts");
  const { database } = await import("../lib/fleet/db.ts");
  const { digest } = await import("../lib/fleet/security.ts");
  const db = database();
  const fails = (status) => error => error.status === status;
  const password = "a-long-and-unique-test-password";
  let admin, pilot, pilotSession, aircraft, other, beta;
  const snapshot = (age = 0) => ({ capturedAt: Date.now() - age, mode: "LOITER", armed: false, voltage: 15.4, latitude: 40.7, longitude: -73.9 });
  const exchange = (drone, extra = {}) => fleet.gatewayExchange(drone.token, { firmware: "ardupilot", telemetry: snapshot(), capabilities: ["hold", "rtl", "land"], acknowledgements: [], ...extra });
  try {
    await t.test("first administrator requires the setup token and can be created once", async () => {
      await assert.rejects(() => fleet.setupAccount({ setupToken: "wrong", email: "admin@example.com", name: "Admin", password }), fails(403));
      const session = await fleet.setupAccount({ setupToken: process.env.FLEET_SETUP_TOKEN, email: "Admin@Example.com", name: "Admin", password });
      admin = session.user;
      assert.equal(admin.role, "admin");
      assert.equal(fleet.setupRequired(), false);
      assert.equal(fleet.currentUser(session.token).email, "admin@example.com");
      assert.equal(fleet.currentUser("admin@example.com"), null);
      assert.notEqual(db.prepare("SELECT password_hash FROM users WHERE id=?").get(admin.id).password_hash, password);
      assert.equal(db.prepare("SELECT token_hash FROM sessions").get().token_hash, digest(session.token));
      await assert.rejects(() => fleet.setupAccount({ setupToken: process.env.FLEET_SETUP_TOKEN, email: "second@example.com", name: "Second", password }), fails(409));
    });
    await t.test("passwords are verified and invitations are single use with fixed roles", async () => {
      await assert.rejects(() => fleet.login({ email: admin.email, password: "incorrect" }), fails(401));
      await assert.rejects(() => fleet.login({ email: "missing@example.com", password }), fails(401));
      const invite = fleet.inviteUser(admin, { email: "pilot@example.com", role: "pilot" });
      pilotSession = await fleet.acceptInvite({ token: invite.token, name: "Pilot", password, role: "admin" });
      pilot = pilotSession.user;
      assert.equal(pilot.role, "pilot");
      await assert.rejects(() => fleet.acceptInvite({ token: invite.token, name: "Replay", password }), fails(410));
      assert.throws(() => fleet.inviteUser(pilot, { email: "intruder@example.com" }), fails(403));
      const expired = fleet.inviteUser(admin, { email: "expired@example.com" });
      db.prepare("UPDATE invites SET expires_at=0 WHERE token_hash=?").run(digest(expired.token));
      await assert.rejects(() => fleet.acceptInvite({ token: expired.token, name: "Expired", password }), fails(410));
      assert.equal((await fleet.login({ email: pilot.email, password })).user.id, pilot.id);
    });
    await t.test("pilots cannot assign aircraft to other users or access their data", () => {
      aircraft = fleet.registerDrone(pilot, { name: "Pilot aircraft", firmware: "ardupilot", ownerId: admin.id });
      other = fleet.registerDrone(admin, { name: "Admin aircraft", firmware: "px4" });
      beta = fleet.registerDrone(pilot, { name: "FPV", firmware: "betaflight" });
      const state = fleet.fleetState(pilot);
      assert.equal(state.drones.find(d => d.id === aircraft.id).owner_id, pilot.id);
      assert.equal(state.drones.length, 2);
      assert.equal(state.users.length, 0);
      assert.equal(fleet.fleetState(admin).drones.length, 3);
      assert.throws(() => fleet.rotateDroneToken(pilot, other.id), fails(404));
      assert.throws(() => fleet.queueCommand(pilot, other.id, { action: "rtl", requestId: "cross-user" }), fails(404));
      assert.equal(JSON.stringify(state).includes("token_hash"), false);
      assert.equal(Object.getPrototypeOf(state.user), Object.prototype);
      assert.equal(Object.getPrototypeOf(fleet.fleetState(admin).users[0]), Object.prototype);
    });
    await t.test("gateway credentials, firmware and telemetry are validated", () => {
      assert.throws(() => fleet.gatewayExchange("wrong", { firmware: "ardupilot", telemetry: snapshot(), capabilities: [] }), fails(401));
      assert.throws(() => exchange(aircraft, { firmware: "px4" }), fails(409));
      assert.throws(() => exchange(aircraft, { telemetry: { ...snapshot(), latitude: 200 } }), fails(400));
      assert.throws(() => exchange(aircraft, { telemetry: { ...snapshot(), batteryPercent: "100" } }), fails(400));
      assert.throws(() => exchange(aircraft, { capabilities: ["shell"] }), fails(400));
      exchange(aircraft);
      assert.equal(fleet.fleetState(pilot).drones.find(d => d.id === aircraft.id).controllerOnline, true);
      assert.throws(() => fleet.queueCommand(pilot, aircraft.id, { action: "hold", requestId: "disabled" }), fails(409));
    });
    await t.test("commands are owned, idempotent, dispatched once, and require controller acknowledgement", () => {
      process.env.FLEET_ENABLE_COMMANDS = "true";
      const command = fleet.queueCommand(pilot, aircraft.id, { action: "hold", requestId: "hold-request" });
      assert.equal(command.status, "queued");
      assert.equal(fleet.queueCommand(pilot, aircraft.id, { action: "hold", requestId: "hold-request" }).id, command.id);
      assert.throws(() => fleet.queueCommand(pilot, aircraft.id, { action: "land", requestId: "hold-request" }), fails(409));
      assert.throws(() => fleet.queueCommand(pilot, aircraft.id, { action: "rtl", requestId: "concurrent" }), fails(409));
      assert.equal(exchange(aircraft).command.id, command.id);
      assert.equal(exchange(aircraft).command, null);
      exchange(other, { firmware: "px4", acknowledgements: [{ id: command.id, status: "accepted" }] });
      assert.equal(db.prepare("SELECT status FROM commands WHERE id=?").get(command.id).status, "dispatched");
      exchange(aircraft, { acknowledgements: [{ id: command.id, status: "accepted", detail: "Controller ACK" }] });
      assert.equal(db.prepare("SELECT status FROM commands WHERE id=?").get(command.id).status, "accepted");
      exchange(aircraft, { acknowledgements: [{ id: command.id, status: "rejected" }] });
      assert.equal(db.prepare("SELECT status FROM commands WHERE id=?").get(command.id).status, "accepted");
      assert.equal(fleet.fleetState(pilot).commands.every(c => c.drone_id !== other.id), true);
      assert.equal(Object.getPrototypeOf(fleet.fleetState(pilot).commands[0]), Object.prototype);
    });
    await t.test("expired and unacknowledged commands are not replayed", () => {
      const expired = fleet.queueCommand(pilot, aircraft.id, { action: "rtl", requestId: "expired-request" });
      db.prepare("UPDATE commands SET expires_at=0 WHERE id=?").run(expired.id);
      assert.equal(exchange(aircraft).command, null);
      assert.equal(db.prepare("SELECT status FROM commands WHERE id=?").get(expired.id).status, "expired");
      const lost = fleet.queueCommand(pilot, aircraft.id, { action: "land", requestId: "lost-request" });
      assert.equal(exchange(aircraft).command.id, lost.id);
      db.prepare("UPDATE commands SET dispatched_at=0 WHERE id=?").run(lost.id);
      assert.equal(exchange(aircraft).command, null);
      assert.equal(db.prepare("SELECT status FROM commands WHERE id=?").get(lost.id).status, "unknown");
    });
    await t.test("internet connectivity cannot substitute for fresh controller telemetry", () => {
      exchange(aircraft, { telemetry: snapshot(20000) });
      const drone = fleet.fleetState(pilot).drones.find(d => d.id === aircraft.id);
      assert.equal(drone.online, true);
      assert.equal(drone.controllerOnline, false);
      assert.throws(() => fleet.queueCommand(pilot, aircraft.id, { action: "rtl", requestId: "stale" }), fails(409));
      exchange(aircraft, { telemetry: null });
      assert.throws(() => fleet.queueCommand(pilot, aircraft.id, { action: "rtl", requestId: "no-controller" }), fails(409));
      exchange(beta, { firmware: "betaflight" });
      assert.deepEqual(fleet.fleetState(pilot).drones.find(d => d.id === beta.id).capabilities, []);
      assert.throws(() => fleet.queueCommand(pilot, beta.id, { action: "rtl", requestId: "betaflight" }), fails(409));
    });
    await t.test("key replacement revokes the old gateway and expires queued work", () => {
      exchange(aircraft);
      const queued = fleet.queueCommand(pilot, aircraft.id, { action: "hold", requestId: "key-rotation" });
      const replacement = fleet.rotateDroneToken(pilot, aircraft.id);
      assert.throws(() => exchange(aircraft), fails(401));
      assert.equal(db.prepare("SELECT status FROM commands WHERE id=?").get(queued.id).status, "expired");
      assert.equal(fleet.fleetState(pilot).drones.find(d => d.id === aircraft.id).online, false);
      assert.equal(exchange(replacement).droneId, aircraft.id);
    });
    await t.test("session expiry and logout are enforced by the persistent store", async () => {
      assert.equal(fleet.currentUser(pilotSession.token).id, pilot.id);
      db.prepare("UPDATE sessions SET expires_at=0 WHERE token_hash=?").run(digest(pilotSession.token));
      assert.equal(fleet.currentUser(pilotSession.token), null);
      const session = await fleet.login({ email: pilot.email, password });
      fleet.logout(session.token);
      assert.equal(fleet.currentUser(session.token), null);
      const reader = new DatabaseSync(process.env.FLEET_DATABASE_PATH);
      assert.equal(reader.prepare("SELECT count(*) AS count FROM users").get().count, 2);
      assert.ok(reader.prepare("SELECT count(*) AS count FROM audit").get().count > 10);
      reader.close();
    });
    await t.test("persistent login throttling limits repeated password attempts", async () => {
      for (let i = 0; i < 10; i++) await assert.rejects(() => fleet.login({ email: "throttled@example.com", password: "wrong" }), fails(401));
      await assert.rejects(() => fleet.login({ email: "throttled@example.com", password: "wrong" }), fails(429));
    });
  } finally {
    db.close();
    delete process.env.FLEET_DATABASE_PATH;
    delete process.env.FLEET_SETUP_TOKEN;
    delete process.env.FLEET_ENABLE_COMMANDS;
    await rm(directory, { recursive: true, force: true });
  }
});
