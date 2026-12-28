import { DurableObject } from "cloudflare:workers";
import { accountRequest } from "./accounts.js";
export { Accounts } from "./accounts.js";

export { GameRoom41 } from "./server/GameRoom.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/v41/")) {
      const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
      if (!local && !/^[a-z0-9-]+-riftline-relay\.officialtips527\.workers\.dev$/.test(url.hostname))
        return new Response("V41 test previews only", { status: 403 });
      if (url.pathname === "/v41/health")
        return Response.json({ build: 44, modes: ["solo","teams"], maxPlayers: 8, defaultHP: 250, protocol: 41, targetHz: 30, physicsHz: 120, test: true });
      const pin = url.pathname.match(/^\/v41\/room\/([0-9]{6})$/);
      if (!pin) return new Response("Invalid room", { status: 404 });
      if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket")
        return new Response("WebSocket only", { status: 426 });
      return env.MATCHES41.get(env.MATCHES41.idFromName(pin[1])).fetch(request);
    }
    if (url.pathname.startsWith("/v1/account/")) return accountRequest(request, env);
    const match = url.pathname.match(/^\/room\/(\d{6})$/);
    if (!match) return new Response("Riftline relay is running");
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket")
      return new Response("WebSocket only", { status: 426 });
    return env.ROOMS.get(env.ROOMS.idFromName(match[1])).fetch(request);
  }
};

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
export class Room extends DurableObject {
  async fetch(request) {
    const query = new URL(request.url).searchParams;
    const host = query.get("role") === "host";
    const hosts = this.ctx.getWebSockets("host");
    if (host && hosts.length) return new Response("PIN in use", { status: 409 });
    if (!host && !hosts.length) return new Response("No such room", { status: 404 });
    if (!host && this.ctx.getWebSockets("guest").length >= 9)
      return new Response("Room full", { status: 403 });

    const [client, server] = Object.values(new WebSocketPair());
    const id = crypto.randomUUID();
    const fast = host && query.get("wire") === "2";
    this.ctx.acceptWebSocket(server, host ? ["host"] : ["guest", id]);
    server.serializeAttachment({ id, host, fast });
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, data) {
    if (typeof data !== "string" || data.length > 200000) return ws.close(1009, "Too big");
    const me = ws.deserializeAttachment();
    let peer, frame;
    if (me.host) {
      let to;
      if (me.fast && data[0] === "@" && data[37] === "\n") {
        to = data.slice(1, 37);
        frame = data.slice(38);
      } else {
        try { ({ to, msg: frame } = JSON.parse(data)); }
        catch { return ws.close(1007, "Invalid packet"); }
      }
      if (typeof to !== "string" || !uuid.test(to) || typeof frame !== "string")
        return ws.close(1008, "Invalid guest");
      peer = this.ctx.getWebSockets(to)[0];
      if (!peer) return; // guest already disconnected
    } else {
      peer = this.ctx.getWebSockets("host")[0];
      if (!peer) return ws.close(4000,"Host left");
      frame = peer.deserializeAttachment().fast
        ? "@" + me.id + "\n" + data
        : JSON.stringify({ from: me.id, msg: data });
    }
    try { peer.send(frame); }
    catch { try { peer.close(1011, "Delivery failed"); } catch {} }
  }

  webSocketClose(ws) { this.drop(ws); }
  webSocketError(ws) { this.drop(ws); }
  drop(ws) {
    if (!ws.deserializeAttachment().host) return;
    if (this.ctx.getWebSockets("host").some(s => s !== ws && s.readyState === 1)) return;
    for (const g of this.ctx.getWebSockets("guest")) {
      try { g.close(4000, "Host left"); } catch {}
    }
  }
}
