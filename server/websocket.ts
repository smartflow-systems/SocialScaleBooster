import { WebSocketServer, WebSocket } from 'ws';
import { Server as HTTPServer } from 'http';
import { IncomingMessage } from 'http';
import { URL } from 'url';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.SFS_JWT_SECRET || 'sfs-dev-secret-change-in-production';

interface JWTPayload {
  userId: number;
  username: string;
  email: string;
}

let _analyticsWSInstance: AnalyticsWebSocketServer | null = null;

export function getAnalyticsWS(): AnalyticsWebSocketServer | null {
  return _analyticsWSInstance;
}

export function setAnalyticsWS(instance: AnalyticsWebSocketServer): void {
  _analyticsWSInstance = instance;
}

function parseUserIdFromRequest(req: IncomingMessage): number | null {
  try {
    const rawUrl = req.url ?? '';
    const parsed = new URL(rawUrl, 'http://localhost');
    const token = parsed.searchParams.get('token');
    if (!token) return null;
    const payload = jwt.verify(token, JWT_SECRET) as JWTPayload;
    return payload.userId ?? null;
  } catch {
    return null;
  }
}

// This socket carries only real, event-driven notifications (a scheduled
// post publishing or failing, sent by the post scheduler). It used to also
// broadcast randomised metrics and invented activity events on timers;
// those were fabricated numbers presented as the user's own data and have
// been removed. Analytics figures come from GET /api/analytics/metrics,
// which derives them from the user's stored rows.
export class AnalyticsWebSocketServer {
  private wss: WebSocketServer;
  private clients: Set<WebSocket> = new Set();
  private userClients: Map<number, Set<WebSocket>> = new Map();

  constructor(server: HTTPServer) {
    this.wss = new WebSocketServer({ server, path: '/ws/analytics' });

    this.wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
      console.log('Analytics WebSocket client connected');
      this.clients.add(ws);

      const userId = parseUserIdFromRequest(req);
      if (userId !== null) {
        if (!this.userClients.has(userId)) {
          this.userClients.set(userId, new Set());
        }
        this.userClients.get(userId)!.add(ws);
      }

      ws.on('close', () => {
        console.log('Analytics WebSocket client disconnected');
        this.clients.delete(ws);
        if (userId !== null) {
          const sockets = this.userClients.get(userId);
          if (sockets) {
            sockets.delete(ws);
            if (sockets.size === 0) this.userClients.delete(userId);
          }
        }
      });

      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
        this.clients.delete(ws);
        if (userId !== null) {
          const sockets = this.userClients.get(userId);
          if (sockets) {
            sockets.delete(ws);
            if (sockets.size === 0) this.userClients.delete(userId);
          }
        }
      });
    });
  }

  private sendToUser(userId: number, message: any) {
    const sockets = this.userClients.get(userId);
    if (!sockets || sockets.size === 0) return;
    const data = JSON.stringify(message);
    sockets.forEach(ws => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      }
    });
  }

  public broadcastPostPublished(post: { id: number; platform: string; content: string; userId: number }) {
    this.sendToUser(post.userId, {
      type: 'post_published',
      data: {
        id: post.id,
        platform: post.platform,
        content: post.content,
        userId: post.userId,
        publishedAt: Date.now(),
      }
    });
  }

  public broadcastPostFailed(post: { id: number; platform: string; content: string; userId: number }) {
    this.sendToUser(post.userId, {
      type: 'post_failed',
      data: {
        id: post.id,
        platform: post.platform,
        content: post.content,
        userId: post.userId,
        failedAt: Date.now(),
      }
    });
  }

  public close() {
    this.wss.close();
  }
}
