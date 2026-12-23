import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { SAFE_USER_SELECT } from '../auth/strategies/jwt.strategy';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: {
    user: {
      findUnique: jest.Mock;
      update: jest.Mock;
    };
  };

  const mockSafeUser = {
    id: 'user-1',
    name: 'Alex Mercer',
    email: 'alex@trafficflow.io',
    role: 'Urban Intelligence Operator',
    plan: 'Pro Member',
    avatar: 'https://i.pravatar.cc/120?img=8',
    mapStyle: 'Vector Terrain',
    pushNotifs: true,
    delayThresh: 15,
    createdAt: new Date('2026-12-08T00:00:00Z'),
  };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('updates allowed profile preferences and returns SafeUser', async () => {
    const updatedUser = {
      ...mockSafeUser,
      name: 'Ayomide O.',
      mapStyle: 'Satellite',
      pushNotifs: false,
      delayThresh: 25,
    };
    prisma.user.update.mockResolvedValue(updatedUser);

    const result = await service.updateMe('user-1', {
      name: 'Ayomide O.',
      mapStyle: 'Satellite',
      pushNotifs: false,
      delayThresh: 25,
    });

    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: {
        name: 'Ayomide O.',
        mapStyle: 'Satellite',
        pushNotifs: false,
        delayThresh: 25,
      },
      select: SAFE_USER_SELECT,
    });
    expect(result).toEqual(updatedUser);
  });

  it('returns current user without writing when payload is empty', async () => {
    prisma.user.findUnique.mockResolvedValue(mockSafeUser);

    const result = await service.updateMe('user-1', {});

    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      select: SAFE_USER_SELECT,
    });
    expect(result).toEqual(mockSafeUser);
  });

  it('throws NotFoundException when empty update user does not exist', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.updateMe('missing-id', {})).rejects.toThrow(
      NotFoundException,
    );
  });
});
