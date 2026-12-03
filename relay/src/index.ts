import { DurableObject } from 'cloudflare:workers';

/**
 * The online relay. Each game has a room named by its code. The host phone
 * runs the game; the relay only passes messages between the host and the
 * guest and tells each side when the other connects or leaves. It never
 * reads game messages.
 *
 * Relay notices sent to clients: {"t":"relay","peer":true|false} and
 * {"t":"relay","error":"..."} (followed by a close).
 */

interface Env {
  ROOMS: DurableObjectNamespace<Room>;
  ASSETS: Fetcher;
}

type Role = 'host' | 'guest';
const CODE = /^[A-Z0-9]{4,8}$/;
const notice = (body: object) => JSON.stringify({ t: 'relay', ...body });
const other = (role: Role): Role => (role === 'host' ? 'guest' : 'host');

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/room\/([A-Za-z0-9]+)$/);
    if (!match) return env.ASSETS.fetch(request);
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    const code = match[1].toUpperCase();
    const role = url.searchParams.get('role');
    if (!CODE.test(code) || (role !== 'host' && role !== 'guest')) return new Response('Bad room or role', { status: 400 });
    return env.ROOMS.getByName(code).fetch(request);
  },
};

export class Room extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    const role = new URL(request.url).searchParams.get('role') as Role;
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, [role]);

    if (role === 'guest' && this.ctx.getWebSockets('host').length === 0) {
      server.send(notice({ error: 'No game with this code. Check the code with the host.' }));
      server.close(4004, 'No host');
      return new Response(null, { status: 101, webSocket: client });
    }
    // A player reconnecting replaces their old connection.
    for (const old of this.ctx.getWebSockets(role)) if (old !== server) old.close(4000, 'Replaced');
    const peers = this.ctx.getWebSockets(other(role));
    server.send(notice({ peer: peers.length > 0 }));
    for (const ws of peers) ws.send(notice({ peer: true }));
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    const role = this.ctx.getTags(ws)[0] as Role;
    for (const peer of this.ctx.getWebSockets(other(role))) peer.send(message);
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string) {
    const role = this.ctx.getTags(ws)[0] as Role;
    // Only a player's current connection leaving counts (not one that was replaced).
    const stillHere = this.ctx.getWebSockets(role).some((s) => s !== ws);
    if (!stillHere) for (const peer of this.ctx.getWebSockets(other(role))) peer.send(notice({ peer: false }));
    const valid = code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code);
    try {
      if (valid) ws.close(code, reason);
      else ws.close();
    } catch {
      // Already closed.
    }
  }
}
