// Riftline relay: one Durable Object per room PIN. The host phone runs the game;
// this only passes messages between the host and the guests.
import { DurableObject } from "cloudflare:workers";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/room\/(\d{6})$/);
    if (!match) return new Response("Riftline relay is running");
    if (request.headers.get("Upgrade") !== "websocket")
      return new Response("WebSocket only", { status: 426 });
    return env.ROOMS.get(env.ROOMS.idFromName(match[1])).fetch(request);
  }
};

export class Room extends DurableObject {
  async fetch(request) {
    const host = new URL(request.url).searchParams.get("role") === "host";
    const hosts = this.ctx.getWebSockets("host");
    if (host && hosts.length) return new Response("PIN in use", { status: 409 });
    if (!host && !hosts.length) return new Response("No such room", { status: 404 });
    if (!host && this.ctx.getWebSockets("guest").length >= 9)
      return new Response("Room full", { status: 403 });

    const [client, server] = Object.values(new WebSocketPair());
    const id = crypto.randomUUID();
    this.ctx.acceptWebSocket(server, host ? ["host"] : ["guest", id]);
    server.serializeAttachment({ id, host });
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, data) {
    if (typeof data !== "string" || data.length > 200000) return ws.close(1009, "Too big");
    const me = ws.deserializeAttachment();
    try {
      if (me.host) {                       // host -> one guest: {to, msg}
        const { to, msg } = JSON.parse(data);
        this.ctx.getWebSockets(to)[0]?.send(msg);
      } else {                             // guest -> host: {from, msg}
        this.ctx.getWebSockets("host")[0]?.send(JSON.stringify({ from: me.id, msg: data }));
      }
    } catch {}
  }

  webSocketClose(ws) { this.drop(ws); }
  webSocketError(ws) { this.drop(ws); }

  drop(ws) {
    if (!ws.deserializeAttachment().host) return;
    for (const g of this.ctx.getWebSockets("guest")) g.close(4000, "Host left");
  }
}
