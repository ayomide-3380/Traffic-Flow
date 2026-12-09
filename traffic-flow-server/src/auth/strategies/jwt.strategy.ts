import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';
import type { JwtPayload, SafeUser } from '../types/auth.types';

export const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  plan: true,
  avatar: true,
  mapStyle: true,
  pushNotifs: true,
  delayThresh: true,
  createdAt: true,
} as const;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey:
        configService.get<string>('JWT_SECRET') ??
        'dev-change-this-trafficflow-secret-key',
    });
  }

  async validate(payload: JwtPayload): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: SAFE_USER_SELECT,
    });
    if (!user) {
      throw new UnauthorizedException('User account no longer exists.');
    }
    return user;
  }
}
