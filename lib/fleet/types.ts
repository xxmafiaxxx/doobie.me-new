export const FIRMWARES = ["betaflight", "ardupilot", "px4"] as const;
export type Firmware = (typeof FIRMWARES)[number];
export type Role = "admin" | "pilot";
export const ACTIONS = ["hold", "rtl", "land"] as const;
export type Action = (typeof ACTIONS)[number];
export type User = { id: string; email: string; name: string; role: Role };
export type Telemetry = {
  capturedAt: number;
  batteryPercent: number | null;
  voltage: number | null;
  altitudeM: number | null;
  groundSpeedMps: number | null;
  headingDeg: number | null;
  latitude: number | null;
  longitude: number | null;
  satellites: number | null;
  armed: boolean | null;
  mode: string;
};
export type Drone = {
  id: string; name: string; firmware: Firmware; owner_id: string; owner_name: string;
  last_seen: number | null; telemetry: Telemetry | null; capabilities: Action[];
  online: boolean; controllerOnline: boolean;
};
export type Command = {
  id: string; drone_id: string; drone_name: string; action: Action; actor_name: string;
  status: "queued" | "dispatched" | "accepted" | "rejected" | "expired" | "unknown";
  created_at: number; expires_at: number; detail: string;
};
export type FleetState = {
  user: User; drones: Drone[]; commands: Command[]; users: User[]; commandsEnabled: boolean; serverTime: number;
};
export const firmwareLabels: Record<Firmware, string> = { betaflight: "Betaflight", ardupilot: "ArduPilot", px4: "PX4" };
export const actionLabels: Record<Action, string> = { hold: "Hold position", rtl: "Return home", land: "Land" };
