"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Activity, ArrowDownToLine, ArrowUpRight, BookOpen, Check, ChevronRight, CircleHelp, Clipboard, Crosshair, KeyRound, LogOut, MapPin, Navigation, Pause, Plane, Plus, Radio, RefreshCw, Search, ShieldCheck, Users, Wifi, X } from "lucide-react";
import type { Action, Drone, FleetState } from "@/lib/fleet/types";
import { actionLabels, firmwareLabels } from "@/lib/fleet/types";
import styles from "./Fleet.module.css";

const TelemetryMap = dynamic(() => import("./TelemetryMap"), { ssr: false, loading: () => <div className={styles.mapEmpty}>Loading position…</div> });
type View = "fleet" | "activity" | "team" | "guide";
type Modal = { kind: "register" } | { kind: "invite" } | { kind: "credentials"; id: string; token: string; firmware: string } | { kind: "command"; drone: Drone; action: Action; requestId: string } | { kind: "rotate"; drone: Drone } | { kind: "invitation"; link: string };

async function api(path: string, body?: unknown, signal?: AbortSignal) {
  const result = await fetch(`/api/fleet/${path}`, { method: body === undefined ? "GET" : "POST", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store", signal });
  if (result.status === 401) { window.location.replace("/login"); throw new Error("Your session has ended. Sign in again."); }
  const data = await result.json();
  if (!result.ok) throw new Error(data.error || "The request failed. Try again.");
  return data;
}

function age(time: number | null, now: number) {
  if (time === null) return "Never connected";
  const seconds = Math.max(0, Math.floor((now - time) / 1000));
  return seconds < 5 ? "Just now" : seconds < 60 ? `${seconds}s ago` : seconds < 3600 ? `${Math.floor(seconds / 60)}m ago` : `${Math.floor(seconds / 3600)}h ago`;
}
const metric = (value: number | null | undefined, decimals = 0) => value == null ? "—" : value.toFixed(decimals);

function ModalDialog({ title, children, close }: { title: string; children: React.ReactNode; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const node = dialog.current; node?.showModal(); return () => node?.close(); }, []);
  return <dialog ref={dialog} className={styles.dialog} aria-labelledby={id} onCancel={event => { event.preventDefault(); close(); }}>
    <div className={styles.modalHeading}><h2 id={id}>{title}</h2><button className={styles.iconButton} type="button" aria-label="Close dialog" onClick={close}><X size={20} /></button></div>
    {children}
  </dialog>;
}

export default function FleetConsole({ initial }: { initial: FleetState }) {
  const [data, setData] = useState(initial);
  const [now, setNow] = useState(initial.serverTime);
  const [view, setView] = useState<View>("fleet");
  const [selectedId, setSelectedId] = useState(initial.drones[0]?.id || "");
  const [query, setQuery] = useState("");
  const [firmware, setFirmware] = useState("all");
  const [error, setError] = useState("");
  const [connectionError, setConnectionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<Modal | null>(null);
  const [copied, setCopied] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = useCallback(async (signal?: AbortSignal) => {
    try { setData(await api("state", undefined, signal)); setConnectionError(""); }
    catch (err) { if (!signal?.aborted) setConnectionError(err instanceof Error ? err.message : "Connection lost. Reconnecting…"); }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    let fetching = false;
    const timer = setInterval(async () => {
      setNow(Date.now());
      if (document.hidden || fetching) return;
      fetching = true;
      try { await refresh(controller.signal); } finally { fetching = false; }
    }, 2000);
    return () => { clearInterval(timer); controller.abort(); };
  }, [refresh]);
  const drones = data.drones.map(drone => ({ ...drone, online: drone.last_seen !== null && now - drone.last_seen < 15000,
    controllerOnline: drone.last_seen !== null && now - drone.last_seen < 15000 && drone.telemetry !== null && now - drone.telemetry.capturedAt < 15000 }));
  const selected = drones.find(drone => drone.id === selectedId) || drones[0];
  const filtered = drones.filter(drone => (firmware === "all" || drone.firmware === firmware) && `${drone.name} ${drone.owner_name}`.toLowerCase().includes(query.toLowerCase()));
  const online = drones.filter(drone => drone.online).length;
  const pending = data.commands.filter(command => ["queued", "dispatched"].includes(command.status)).length;
  const selectedPending = selected && data.commands.some(command => command.drone_id === selected.id && ["queued", "dispatched"].includes(command.status));
  const titles = { fleet: "Fleet overview", activity: "Command history", team: "People & access", guide: "Connect an aircraft" };

  function open(next: Modal) { setError(""); setCopied(false); setModal(next); }
  function close() { if (!busy) { setModal(null); setError(""); } }
  async function copy(value: string) {
    try { await navigator.clipboard.writeText(value); setCopied(true); }
    catch { setError("Copy the text below manually; clipboard access is unavailable."); }
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!modal || busy) return;
    setBusy(true); setError("");
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      if (modal.kind === "register") {
        const created = await api("drones", values);
        setSelectedId(created.id);
        setModal({ kind: "credentials", ...created, firmware: String(values.firmware) });
      } else if (modal.kind === "invite") {
        const created = await api("invites", values);
        setModal({ kind: "invitation", link: `${window.location.origin}/login?mode=invite#token=${created.token}` });
      } else if (modal.kind === "rotate") {
        const created = await api(`drones/${modal.drone.id}/rotate-key`, {});
        setModal({ kind: "credentials", ...created, firmware: modal.drone.firmware });
      } else if (modal.kind === "command") {
        await api(`drones/${modal.drone.id}/commands`, { action: modal.action, requestId: modal.requestId });
        setModal(null);
      }
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save. Try again."); }
    finally { setBusy(false); }
  }

  const commandTable = <div className={styles.tableScroll}><table className={styles.historyTable}><thead><tr><th>Aircraft</th><th>Command</th><th>Operator</th><th>Time (ET)</th><th>Result</th></tr></thead><tbody>
    {data.commands.map(command => <tr key={command.id}><td><strong>{command.drone_name}</strong></td><td>{actionLabels[command.action]}{command.detail && <small>{command.detail}</small>}</td><td>{command.actor_name}</td><td>{new Date(command.created_at).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit" })}</td><td><span className={`${styles.badge} ${command.status === "accepted" ? styles.good : ["rejected", "unknown", "expired"].includes(command.status) ? styles.warn : styles.neutral}`}>{command.status === "accepted" ? "Acknowledged" : command.status}</span></td></tr>)}
  </tbody></table>{data.commands.length === 0 && <div className={styles.emptyActivity}><Activity size={28} /><h3>No commands yet</h3><p>Commands and controller acknowledgements will appear here.</p></div>}</div>;

  return <div className={styles.shell}>
    <aside className={styles.sidebar}>
      <Link href="/" className={styles.wordmark}><Plane size={28} /> doobie<span>flight operations</span></Link>
      <div className={styles.workspace}><span className={styles.workspaceIcon}>D</span><div>Doobie fleet<small>{data.user.role === "admin" ? "Administrator workspace" : "Pilot workspace"}</small></div><ChevronRight size={15} /></div>
      <p className={styles.navLabel}>OPERATIONS</p>
      <nav aria-label="Flight deck">
        {([{ id: "fleet", name: "Fleet overview", Icon: Plane }, { id: "activity", name: "Command history", Icon: Activity }, ...(data.user.role === "admin" ? [{ id: "team", name: "People & access", Icon: Users }] : []), { id: "guide", name: "Connection guide", Icon: BookOpen }] as const).map(item => <button key={item.id} aria-current={view === item.id ? "page" : undefined} className={view === item.id ? styles.navActive : ""} onClick={() => setView(item.id as View)}><item.Icon size={19} />{item.name}{item.id === "fleet" && <span>{drones.length}</span>}</button>)}
      </nav>
      <div className={styles.sidebarBottom}><div className={styles.connectionNote}><Radio size={20} /><strong>Onboard internet</strong><p>Your aircraft connect outward.<br />No incoming ports required.</p></div>
        <div className={styles.account}><span className={styles.avatar}>{data.user.name.slice(0, 1).toUpperCase()}</span><div>{data.user.name}<small>{data.user.role}</small></div><button aria-label="Sign out" className={styles.iconButton} onClick={async () => { try { await api("logout", {}); window.location.replace("/login"); } catch (err) { setConnectionError(err instanceof Error ? err.message : "Could not sign out."); } }}><LogOut size={17} /></button></div>
      </div>
    </aside>
    <div className={styles.main}>
      <header className={styles.topbar}><div><span className={styles.breadcrumb}>Flight deck</span><ChevronRight size={14} /> <strong>{titles[view]}</strong></div><span className={`${styles.syncStatus} ${connectionError ? styles.syncError : ""}`}><i />{connectionError ? "Reconnecting" : "Updates every 2s"}</span></header>
      <div className={styles.content}>
        <div className={styles.pageHeading}><div><p className={styles.eyebrow}>DOOBIE / FLIGHT OPERATIONS</p><h1>{titles[view]}</h1><p className={styles.muted}>{view === "fleet" ? "Every aircraft, every connection, in one place." : view === "activity" ? "Track each request from your flight deck to its controller." : view === "team" ? "Invite operators. Keep aircraft access assigned." : "Bring Betaflight, ArduPilot, and PX4 into your fleet."}</p></div>
          {view === "team" ? <button className={styles.primary} onClick={() => open({ kind: "invite" })}><Plus size={17} />Invite person</button> : <button className={styles.primary} onClick={() => open({ kind: "register" })}><Plus size={17} />Add aircraft</button>}
        </div>
        {connectionError && <p className={styles.error} role="alert">{connectionError} Flight commands are unavailable until the connection returns.</p>}
        {view === "fleet" && <>
          <div className={styles.metrics}><div><span>REGISTERED AIRCRAFT</span><strong>{drones.length.toString().padStart(2, "0")}</strong><small>Your connected fleet</small></div><div><span>GATEWAYS ONLINE</span><strong className={styles.greenText}>{online.toString().padStart(2, "0")}<i className={styles.liveDot} /></strong><small>{drones.length - online} offline or awaiting connection</small></div><div><span>CONTROLLERS LIVE</span><strong>{drones.filter(drone => drone.controllerOnline).length.toString().padStart(2, "0")}</strong><small>Fresh flight-controller telemetry</small></div><div><span>AWAITING ACKNOWLEDGEMENT</span><strong>{pending.toString().padStart(2, "0")}</strong><small>Queued or sent to the gateway</small></div></div>
          <div className={styles.fleetGrid}>
            <section className={styles.panel}><div className={styles.panelHeading}><h2>Your aircraft <span>{drones.length}</span></h2><button className={styles.iconButton} aria-label="Refresh fleet" disabled={refreshing} onClick={async () => { setRefreshing(true); await refresh(); setNow(Date.now()); setRefreshing(false); }}><RefreshCw size={17} className={refreshing ? styles.spinning : ""} /></button></div>
              <div className={styles.filters}><label className={styles.search}><Search size={16} /><input aria-label="Search aircraft" placeholder="Search aircraft or owner" value={query} onChange={event => setQuery(event.target.value)} /></label><select aria-label="Filter by firmware" value={firmware} onChange={event => setFirmware(event.target.value)}><option value="all">All firmware</option><option value="betaflight">Betaflight</option><option value="ardupilot">ArduPilot</option><option value="px4">PX4</option></select></div>
              {drones.length === 0 ? <div className={styles.emptyFleet}><div className={styles.aircraftDiagram} aria-hidden="true"><span /><Plane size={54} strokeWidth={1.2} /><span /></div><span className={styles.eyebrow}>READY WHEN YOU ARE</span><h3>Your first aircraft starts here.</h3><p>Register an aircraft, install its onboard gateway,<br />and watch its connection come online.</p><button className={styles.secondary} onClick={() => open({ kind: "register" })}>Register an aircraft <ArrowUpRight size={16} /></button><div className={styles.supported}>BETAFLIGHT <i /> ARDUPILOT <i /> PX4</div></div> : <div className={styles.aircraftList}>{filtered.map(drone => <button key={drone.id} className={`${styles.aircraftRow} ${selected?.id === drone.id ? styles.aircraftSelected : ""}`} onClick={() => setSelectedId(drone.id)}><span className={styles.droneIcon}><Plane size={25} strokeWidth={1.5} /></span><span className={styles.aircraftName}><strong>{drone.name}</strong><small>{firmwareLabels[drone.firmware]} <span>·</span> {drone.owner_name}</small></span><span className={styles.rowStatus}><span className={`${styles.badge} ${drone.controllerOnline ? styles.good : drone.online ? styles.warn : styles.neutral}`}><i />{drone.controllerOnline ? "Live" : drone.online ? "No FC link" : "Offline"}</span><small>{age(drone.last_seen, now)}</small></span><ChevronRight size={15} /></button>)}{filtered.length === 0 && <p className={styles.noResults}>No aircraft match this search.</p>}</div>}
              <div className={styles.panelFoot}><ShieldCheck size={15} />{data.user.role === "admin" ? "You can manage every aircraft in this workspace." : "Only aircraft assigned to your account appear here."}</div>
            </section>
            <section className={styles.panel}>
              <div className={styles.panelHeading}><h2>{selected ? selected.name : "Aircraft details"}</h2><Crosshair size={18} className={styles.muted} /></div>
              <div className={styles.positionMap}>{selected?.telemetry?.latitude != null && selected.telemetry.longitude != null ? <><TelemetryMap latitude={selected.telemetry.latitude} longitude={selected.telemetry.longitude} name={selected.name} /><span className={styles.mapLabel}>{selected.controllerOnline ? "LIVE POSITION" : "LAST KNOWN POSITION"}</span></> : <div className={styles.mapEmpty}><div className={styles.crosshair}><MapPin size={25} strokeWidth={1.4} /></div><strong>Awaiting GPS position</strong><span>{selected ? "Position appears when the controller reports a GPS fix." : "Select a connected aircraft to see its location."}</span></div>}</div>
              <div className={styles.telemetry}>
                <div className={styles.linkLine}><span><i className={selected?.controllerOnline ? styles.liveDot : styles.offlineDot} />{selected?.controllerOnline ? "Controller connected" : "No live controller data"}</span><small>{selected ? firmwareLabels[selected.firmware] : "—"}</small></div>
                {selected?.telemetry && !selected.controllerOnline && <p className={styles.commandNote}>Showing last received readings · {age(selected.telemetry.capturedAt, now)}</p>}<div className={styles.telemetryGrid}><div><span>BATTERY</span><strong>{metric(selected?.telemetry?.batteryPercent)}<small>%</small></strong><p>{metric(selected?.telemetry?.voltage, 1)} V</p></div><div><span>RELATIVE ALTITUDE</span><strong>{metric(selected?.telemetry?.altitudeM, 1)}<small>m</small></strong><p>Above home / local datum</p></div><div><span>GROUND SPEED</span><strong>{metric(selected?.telemetry?.groundSpeedMps, 1)}<small>m/s</small></strong></div><div><span>FLIGHT MODE</span><strong className={styles.modeText}>{selected?.telemetry?.mode || "—"}</strong><p>{selected?.telemetry?.armed === true ? "Armed" : selected?.telemetry?.armed === false ? "Disarmed" : "Arming state unavailable"}</p></div></div>
                {selected && <><div className={styles.commandHeading}><h3>Flight commands</h3><span className={styles.badge}>{selected.firmware === "betaflight" ? "Telemetry only" : data.commandsEnabled ? "Gateway controlled" : "Disabled"}</span></div><div className={styles.commandButtons}>{([{ action: "hold", Icon: Pause }, { action: "rtl", Icon: Navigation }, { action: "land", Icon: ArrowDownToLine }] as const).map(({ action, Icon }) => <button key={action} className={styles.secondary} disabled={!!connectionError || !data.commandsEnabled || !selected.controllerOnline || !selected.capabilities.includes(action) || !!selectedPending} onClick={() => open({ kind: "command", drone: selected, action, requestId: crypto.randomUUID() })}><Icon size={16} />{actionLabels[action]}</button>)}</div><p className={styles.commandNote}>{selected.firmware === "betaflight" ? "Betaflight connects through MSP for telemetry. Flight commands are not implemented for this adapter." : !data.commandsEnabled ? "Enable commands on the server and onboard agent after validating your controller setup." : !selected.controllerOnline ? "Connect the onboard agent and flight controller to enable supported commands." : "Only commands reported by this gateway are available. Acknowledged means received by the controller."}</p><button className={styles.textLink} onClick={() => open({ kind: "rotate", drone: selected })}><KeyRound size={14} />Replace gateway key</button></>}
              </div>
            </section>
          </div>
          <section className={`${styles.panel} ${styles.recent}`}><div className={styles.panelHeading}><h2>Recent commands</h2><button className={styles.textLink} onClick={() => setView("activity")}>View history <ArrowUpRight size={15} /></button></div>{commandTable}</section>
        </>}
        {view === "activity" && <section className={styles.panel}><div className={styles.panelHeading}><h2>Command log</h2><span className={styles.muted}>Latest 60 requests</span></div>{commandTable}<div className={styles.panelFoot}><CircleHelp size={16} />An acknowledgement confirms acceptance, not completion of a flight action.</div></section>}
        {view === "team" && data.user.role === "admin" && <section className={styles.panel}><div className={styles.panelHeading}><h2>Workspace members</h2><span className={styles.muted}>{data.users.length} people</span></div>{data.users.map(user => <div className={styles.personRow} key={user.id}><span className={styles.avatar}>{user.name.slice(0, 1).toUpperCase()}</span><div><strong>{user.name}</strong><small>{user.email}</small></div><span className={styles.badge}>{user.role === "admin" ? "Administrator" : "Pilot"}</span><small>{drones.filter(drone => drone.owner_id === user.id).length} aircraft</small></div>)}<div className={styles.panelFoot}><ShieldCheck size={16} />Administrators see all aircraft. Pilots see and control their own aircraft.</div></section>}
        {view === "guide" && <section className={`${styles.panel} ${styles.guide}`}><div className={styles.guideIntro}><Radio size={36} strokeWidth={1.3} /><h2>From flight controller to flight deck.</h2><p>Run the gateway agent on an onboard computer with internet access. It reads the local controller and makes outbound HTTPS requests to your server.</p></div><ol><li><strong>Register your aircraft</strong><p>Choose Betaflight, ArduPilot, or PX4 and assign an owner. Save the gateway key shown once.</p></li><li><strong>Connect the onboard computer</strong><p>Connect its local serial port to the flight controller. Enable MSP for Betaflight or MAVLink for ArduPilot and PX4.</p></li><li><strong>Install and run the agent</strong><pre>python -m pip install -r gateway/requirements.txt{"\n"}python gateway/agent.py --firmware ardupilot --device /dev/ttyACM0</pre><p>Set DOOBIE_SERVER_URL and DOOBIE_GATEWAY_TOKEN in the agent environment. Use your registered firmware name and actual serial device.</p></li><li><strong>Verify the connection</strong><p>The aircraft appears live when fresh telemetry arrives. ArduPilot and PX4 commands require FLEET_ENABLE_COMMANDS=true on the server and --enable-commands on the agent. Betaflight is telemetry only.</p></li></ol><div className={styles.guideFoot}>Commands expire after 10 seconds and are dispatched once. The onboard controller retains its configured failsafes during internet loss.</div></section>}
        <footer className={styles.consoleFooter}><span><Plane size={13} /> DOOBIE FLIGHT OPERATIONS</span><span>Betaflight · ArduPilot · PX4</span></footer>
      </div>
    </div>
    {modal && <ModalDialog title={modal.kind === "register" ? "Add an aircraft" : modal.kind === "invite" ? "Invite a person" : modal.kind === "credentials" ? "Connect your onboard gateway" : modal.kind === "invitation" ? "Invitation ready" : modal.kind === "rotate" ? "Replace gateway key?" : `${actionLabels[modal.action]}?`} close={close}>
      <form onSubmit={submit} className={styles.modalBody}>
        {modal.kind === "register" && <><p className={styles.muted}>Register the aircraft before connecting its onboard agent.</p><label>Aircraft name<input name="name" placeholder="e.g. Brooklyn Scout" maxLength={80} required autoFocus /></label><label>Flight-controller firmware<select name="firmware" required><option value="ardupilot">ArduPilot / Pixhawk</option><option value="px4">PX4 / Pixhawk</option><option value="betaflight">Betaflight / MSP telemetry</option></select></label>{data.user.role === "admin" && <label>Aircraft owner<select name="ownerId" defaultValue={data.user.id}>{data.users.map(user => <option key={user.id} value={user.id}>{user.name} ({user.email})</option>)}</select></label>}</>}
        {modal.kind === "invite" && <><p className={styles.muted}>Create a single-use invitation that expires in 24 hours. Share it directly with the intended person.</p><label>Email address<input name="email" type="email" required maxLength={254} autoFocus /></label><label>Access level<select name="role"><option value="pilot">Pilot — assigned aircraft</option><option value="admin">Administrator — entire fleet</option></select></label></>}
        {modal.kind === "credentials" && <><p className={styles.muted}>This key is shown once. Save it on the onboard computer. Replacing the key disconnects the old gateway.</p><label>Aircraft ID<input readOnly value={modal.id} /></label><label>Gateway environment<textarea readOnly rows={3} value={`DOOBIE_SERVER_URL=${window.location.origin}\nDOOBIE_GATEWAY_TOKEN=${modal.token}`} /></label><pre>python gateway/agent.py --firmware {modal.firmware} --device /dev/ttyACM0</pre><button type="button" className={styles.secondary} onClick={() => copy(`DOOBIE_SERVER_URL=${window.location.origin}\nDOOBIE_GATEWAY_TOKEN=${modal.token}`)}>{copied ? <Check size={16} /> : <Clipboard size={16} />}{copied ? "Copied" : "Copy environment"}</button></>}
        {modal.kind === "invitation" && <><p className={styles.muted}>Send this private link to your invitee. The invitation expires in 24 hours and can be used once.</p><textarea readOnly rows={3} value={modal.link} /><button type="button" className={styles.secondary} onClick={() => copy(modal.link)}>{copied ? <Check size={16} /> : <Clipboard size={16} />}{copied ? "Copied" : "Copy invitation link"}</button></>}
        {modal.kind === "rotate" && <p className={styles.muted}>The current gateway key for <strong>{modal.drone.name}</strong> will stop working immediately. Pending commands will be cancelled or marked unknown. Install the replacement key on its onboard computer to reconnect.</p>}
        {modal.kind === "command" && <><p className={styles.muted}>Send <strong>{actionLabels[modal.action].toLowerCase()}</strong> to <strong>{modal.drone.name}</strong> through its onboard gateway?</p><div className={styles.confirmInfo}><Radio size={19} /><span>This request expires in 10 seconds. The command log will show the controller acknowledgement; it does not confirm the maneuver has finished.</span></div></>}
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.modalActions}><button type="button" className={styles.secondary} onClick={close} disabled={busy}>{modal.kind === "credentials" || modal.kind === "invitation" ? "Done" : "Cancel"}</button>{modal.kind !== "credentials" && modal.kind !== "invitation" && <button className={styles.primary} disabled={busy}>{busy ? "Saving…" : modal.kind === "register" ? "Register aircraft" : modal.kind === "invite" ? "Create invitation" : modal.kind === "rotate" ? "Replace key" : "Send command"}</button>}</div>
      </form>
    </ModalDialog>}
  </div>;
}

