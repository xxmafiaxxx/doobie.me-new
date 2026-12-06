import { NextRequest } from "next/server";
import { authenticated, sameOrigin, jsonBody, response, sessionResponse, failure } from "@/lib/fleet/http";
import { SESSION_COOKIE, FleetError } from "@/lib/fleet/security";
import { setupRequired, setupAccount, login, logout, acceptInvite, inviteUser, fleetState, registerDrone, rotateDroneToken, queueCommand, gatewayExchange } from "@/lib/fleet/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ path: string[] }> };

export async function GET(request: NextRequest, context: Context) {
  try {
    const route = (await context.params).path.join("/");
    if (route === "setup") return response({ setupRequired: setupRequired() });
    if (route === "state") return response(fleetState(authenticated(request)));
    throw new FleetError("Endpoint not found.", 404);
  } catch (error) { return failure(error); }
}

export async function POST(request: NextRequest, context: Context) {
  try {
    const parts = (await context.params).path;
    const route = parts.join("/");
    if (route === "gateway") {
      const authorization = request.headers.get("authorization") || "";
      if (!/^Bearer [A-Za-z0-9_-]{43}$/.test(authorization)) throw new FleetError("Gateway credentials required.", 401);
      return response(gatewayExchange(authorization.slice(7), await jsonBody(request)));
    }
    sameOrigin(request);
    if (route === "logout") {
      logout(request.cookies.get(SESSION_COOKIE)?.value);
      const res = response({ ok: true });
      res.cookies.delete(SESSION_COOKIE);
      return res;
    }
    const input = await jsonBody(request);
    if (route === "setup") return sessionResponse(await setupAccount(input));
    if (route === "login") return sessionResponse(await login(input));
    if (route === "accept-invite") return sessionResponse(await acceptInvite(input));
    const user = authenticated(request);
    if (route === "invites") return response(inviteUser(user, input), 201);
    if (route === "drones") return response(registerDrone(user, input), 201);
    if (parts.length === 3 && parts[0] === "drones") {
      if (parts[2] === "rotate-key") return response(rotateDroneToken(user, parts[1]));
      if (parts[2] === "commands") return response(queueCommand(user, parts[1], input), 201);
    }
    throw new FleetError("Endpoint not found.", 404);
  } catch (error) { return failure(error); }
}
