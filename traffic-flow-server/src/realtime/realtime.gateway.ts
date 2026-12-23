import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server } from 'socket.io';
import { getCorsOptions } from '../config/cors.config';
import { REALTIME_EVENTS, type PresenceCountPayload } from './realtime.types';

@WebSocketGateway({
  cors: getCorsOptions(),
})
export class RealtimeGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server?: Server;

  handleConnection(): void {
    this.broadcastPresenceCount();
  }

  handleDisconnect(): void {
    this.broadcastPresenceCount();
  }

  getViewerCount(): number {
    return this.server?.sockets?.sockets?.size ?? 0;
  }

  emit<T>(event: string, payload: T): void {
    this.server?.emit(event, payload);
  }

  private broadcastPresenceCount(): void {
    const payload: PresenceCountPayload = {
      count: this.getViewerCount(),
    };
    this.emit(REALTIME_EVENTS.PRESENCE_COUNT, payload);
  }
}
