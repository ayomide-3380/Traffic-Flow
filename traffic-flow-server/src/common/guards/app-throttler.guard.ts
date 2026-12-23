import { ExecutionContext, Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerGuard,
  type ThrottlerModuleOptions,
  type ThrottlerStorage,
} from '@nestjs/throttler';

interface TrackerRequest {
  ip?: string;
  ips?: string[];
  path?: string;
  originalUrl?: string;
  url?: string;
  user?: { id?: string };
  headers?: { authorization?: string };
}

@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storageService: ThrottlerStorage,
    reflector: Reflector,
    @Optional() private readonly jwtService?: JwtService,
    @Optional() private readonly configService?: ConfigService,
  ) {
    super(options, storageService, reflector);
  }

  protected override async shouldSkip(
    context: ExecutionContext,
  ): Promise<boolean> {
    if (context.getType() !== 'http') {
      return true;
    }
    return super.shouldSkip(context);
  }

  protected override async getTracker(
    req: Record<string, unknown>,
  ): Promise<string> {
    const request = req as TrackerRequest;
    const url = request.originalUrl ?? request.url ?? request.path ?? '';

    // Auth login/register must always be throttled per IP
    if (!url.includes('/auth/login') && !url.includes('/auth/register')) {
      if (request.user?.id) {
        return `user:${request.user.id}`;
      }

      const authHeader = request.headers?.authorization;
      const secret = this.configService?.get<string>('JWT_SECRET')?.trim();
      if (
        authHeader?.startsWith('Bearer ') &&
        this.jwtService &&
        secret
      ) {
        const token = authHeader.slice(7).trim();
        if (token) {
          try {
            const payload = this.jwtService.verify<{ sub?: unknown }>(token, {
              secret,
            });
            if (typeof payload.sub === 'string' && payload.sub.length > 0) {
              return `user:${payload.sub}`;
            }
          } catch {
            // Invalid token falls back to IP tracking
          }
        }
      }
    }

    return super.getTracker(req);
  }

  protected override getErrorMessage(): Promise<string> {
    return Promise.resolve(
      'Too many requests. Please wait a minute before trying again.',
    );
  }
}
