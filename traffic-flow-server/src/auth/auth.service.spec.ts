import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: {
      findUnique: jest.Mock;
      create: jest.Mock;
    };
  };
  let jwtService: {
    signAsync: jest.Mock;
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
        create: jest.fn(),
      },
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('mock.jwt.token'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('registers a new user with a bcrypt-hashed password and returns a JWT', async () => {
    let savedPasswordHash = '';
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(
      ({ data }: { data: { passwordHash: string } }) => {
        savedPasswordHash = data.passwordHash;
        return Promise.resolve(mockSafeUser);
      },
    );

    const res = await service.register({
      name: 'Alex Mercer',
      email: 'alex@trafficflow.io',
      password: 'password123',
    });

    expect(res).toEqual({
      accessToken: 'mock.jwt.token',
      user: mockSafeUser,
    });
    expect(prisma.user.create).toHaveBeenCalledTimes(1);
    expect(savedPasswordHash).not.toBe('password123');
    expect(await bcrypt.compare('password123', savedPasswordHash)).toBe(true);
  });

  it('throws ConflictException when registering an existing email', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'user-1' });

    await expect(
      service.register({
        name: 'Alex Mercer',
        email: 'alex@trafficflow.io',
        password: 'password123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('logs in a valid user and returns JWT + sanitized user', async () => {
    const passwordHash = await bcrypt.hash('password123', 10);
    prisma.user.findUnique.mockResolvedValue({
      ...mockSafeUser,
      passwordHash,
    });

    const res = await service.login({
      email: 'alex@trafficflow.io',
      password: 'password123',
    });

    expect(res).toEqual({
      accessToken: 'mock.jwt.token',
      user: mockSafeUser,
    });
  });

  it('throws UnauthorizedException when password does not match', async () => {
    const passwordHash = await bcrypt.hash('password123', 10);
    prisma.user.findUnique.mockResolvedValue({
      ...mockSafeUser,
      passwordHash,
    });

    await expect(
      service.login({
        email: 'alex@trafficflow.io',
        password: 'wrong-password',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException when profile user does not exist', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.getProfile('missing-id')).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
