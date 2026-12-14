import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, WebSocket } from 'ws';
import type { CitySurveyState, ExhibitionState } from '../shared/citySurveyState.ts';
import type { CityView } from '../shared/cityView.ts';
import type { DisplayMode, ServerEvent } from '../shared/protocol.ts';

/** Monitor channel on /ws: no command is ever read from it, only a client's word about itself (`onMessage`, shared/console.ts ClientStatus). HTTP GET /api/city-state and /api/city-view stay the recovery path after reconnects. */
export function attachRealtime(server: Server, current: () => { displayMode?: DisplayMode; state: CitySurveyState | ExhibitionState; view: CityView },
  onClient?: (event: 'open' | 'close', from: string | undefined) => void, greet?: () => ServerEvent[],
  onMessage?: (text: string, request: IncomingMessage) => void) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const send = (socket: WebSocket, event: ServerEvent) => { if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(event)); };
  server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    if (new URL(request.url ?? '/', 'http://localhost').pathname !== '/ws') { socket.destroy(); return; }
    wss.handleUpgrade(request, socket, head, client => {
      client.on('error', error => console.warn('WebSocket client error', error.message));
      if (onClient) { const from = request.socket.remoteAddress; onClient('open', from); client.on('close', () => onClient('close', from)); }
      if (onMessage) client.on('message', data => { try { onMessage(String(data), request); } catch (error) { console.error('Client status', error); } });
      send(client, { type: 'city-state-snapshot', ...current() });
      for (const extra of greet?.() ?? []) send(client, extra);
    });
  });
  return {
    broadcast(event: ServerEvent) { for (const client of wss.clients) send(client, event); },
    close() { for (const client of wss.clients) client.terminate(); wss.close(); },
  };
}
