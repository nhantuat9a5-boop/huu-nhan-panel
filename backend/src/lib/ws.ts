import { Server as HttpServer } from 'http';
import { WebSocket, WebSocketServer } from 'ws';

export interface RealtimeEvent {
  type: 'CONFIG_UPDATED' | 'LICENSE_REVOKED' | 'ANNOUNCEMENT_UPDATED' | 'PING';
  scope?: string;
  licenseId?: string;
  reason?: string;
  timestamp: string;
}

class RealtimeHub {
  private wss: WebSocketServer | null = null;
  private clients = new Set<WebSocket>();

  attach(server: HttpServer) {
    this.wss = new WebSocketServer({ server, path: '/ws' });
    this.wss.on('connection', (ws) => {
      this.clients.add(ws);
      ws.send(
        JSON.stringify({
          type: 'PING',
          timestamp: new Date().toISOString(),
        })
      );

      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString());
          if (msg?.type === 'PING') {
            ws.send(JSON.stringify({ type: 'PING', timestamp: new Date().toISOString() }));
          }
        } catch {
          // Ignore malformed heartbeat messages
        }
      });

      ws.on('close', () => {
        this.clients.delete(ws);
      });

      ws.on('error', () => {
        this.clients.delete(ws);
      });
    });
  }

  broadcast(event: Omit<RealtimeEvent, 'timestamp'>) {
    const payload = JSON.stringify({
      ...event,
      timestamp: new Date().toISOString(),
    });
    for (const client of this.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }

  broadcastConfigUpdate(scope: string) {
    this.broadcast({ type: 'CONFIG_UPDATED', scope });
  }

  broadcastLicenseRevoked(licenseId: string, reason?: string) {
    this.broadcast({ type: 'LICENSE_REVOKED', licenseId, reason });
  }

  getConnectedCount(): number {
    return this.clients.size;
  }
}

export const realtimeHub = new RealtimeHub();
