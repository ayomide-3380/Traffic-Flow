import { Injectable, Logger } from '@nestjs/common';
import { RealtimeGateway } from './realtime.gateway';

@Injectable()
export class RealtimeService {
  private readonly logger = new Logger(RealtimeService.name);

  constructor(private readonly gateway: RealtimeGateway) {}

  emit<T>(event: string, payload: T): void {
    try {
      this.gateway.emit(event, payload);
    } catch (error) {
      this.logger.warn(
        `Failed to emit realtime event "${event}": ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
