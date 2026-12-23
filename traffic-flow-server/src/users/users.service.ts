import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SAFE_USER_SELECT } from '../auth/strategies/jwt.strategy';
import type { SafeUser } from '../auth/types/auth.types';
import { UpdateMeDto } from './dto/update-me.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async updateMe(userId: string, dto: UpdateMeDto): Promise<SafeUser> {
    const data: {
      name?: string;
      mapStyle?: string;
      pushNotifs?: boolean;
      delayThresh?: number;
    } = {};

    if (dto.name !== undefined) {
      data.name = dto.name;
    }
    if (dto.mapStyle !== undefined) {
      data.mapStyle = dto.mapStyle;
    }
    if (dto.pushNotifs !== undefined) {
      data.pushNotifs = dto.pushNotifs;
    }
    if (dto.delayThresh !== undefined) {
      data.delayThresh = dto.delayThresh;
    }

    if (Object.keys(data).length === 0) {
      const existing = await this.prisma.user.findUnique({
        where: { id: userId },
        select: SAFE_USER_SELECT,
      });
      if (!existing) {
        throw new NotFoundException('User not found.');
      }
      return existing;
    }

    return this.prisma.user.update({
      where: { id: userId },
      data,
      select: SAFE_USER_SELECT,
    });
  }
}
