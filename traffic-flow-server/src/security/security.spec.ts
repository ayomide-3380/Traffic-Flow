import { ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { IncidentType, ReportStatus, Severity } from '@prisma/client';
import request from 'supertest';
import { AppController } from '../app.controller';
import { AppService } from '../app.service';
import { AuthModule } from '../auth/auth.module';
import { AppThrottlerGuard } from '../common/guards/app-throttler.guard';
import { validateEnv } from '../config/env.validation';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeModule } from '../realtime/realtime.module';
import { ReportsModule } from '../reports/reports.module';

describe('Security hardening (HTTP authorization, JWT config, throttling)', () => {
  const TEST_SECRET = 'test-only-jwt-secret-for-security-spec';

  const authorUser = {
    id: 'author-1',
    name: 'Author User',
    email: 'author@trafficflow.io',
    role: 'Urban Intelligence Operator',
    plan: 'Pro Member',
    avatar: 'https://i.pravatar.cc/120?img=8',
    mapStyle: 'Vector Terrain',
    pushNotifs: true,
    delayThresh: 15,
    createdAt: new Date('2026-12-08T00:00:00Z'),
  };

  const otherUser = {
    ...authorUser,
    id: 'other-2',
    name: 'Other User',
    email: 'other@trafficflow.io',
  };

  const adminUser = {
    ...authorUser,
    id: 'admin-3',
    name: 'Admin User',
    email: 'admin@trafficflow.io',
    role: 'ADMIN',
  };

  const baseReport = {
    id: 'rep-1',
    type: IncidentType.Accident,
    title: 'Third Mainland Bridge',
    location: 'Third Mainland Bridge',
    desc: 'Blocked lane',
    latitude: 6.4698,
    longitude: 3.3897,
    affectedRoutes: ['Third Mainland'],
    severity: Severity.SEVERE,
    status: ReportStatus.Active,
    duration: 'Ongoing',
    delay: '+35 min',
    verified: 1,
    upvotes: 1,
    authorId: authorUser.id,
    author: {
      id: authorUser.id,
      name: authorUser.name,
      avatar: authorUser.avatar,
    },
    _count: { comments: 0 },
    createdAt: new Date('2026-12-09T10:00:00Z'),
    updatedAt: new Date('2026-12-09T10:00:00Z'),
  };

  let app: NestExpressApplication;
  let authorToken: string;
  let otherToken: string;
  let adminToken: string;

  const prismaMock = {
    user: {
      findUnique: jest.fn(({ where }: { where: { id?: string; email?: string } }) => {
        if (where.id === authorUser.id) return Promise.resolve(authorUser);
        if (where.id === otherUser.id) return Promise.resolve(otherUser);
        if (where.id === adminUser.id) return Promise.resolve(adminUser);
        return Promise.resolve(null);
      }),
    },
    report: {
      findUnique: jest.fn(({ where }: { where: { id: string } }) => {
        if (where.id === 'rep-1') {
          return Promise.resolve({
            id: 'rep-1',
            authorId: authorUser.id,
            delay: '+35 min',
            severity: Severity.SEVERE,
            isDemo: false,
            createdAt: new Date(),
          });
        }
        return Promise.resolve(null);
      }),
      update: jest.fn(({ data }: { data: { status: ReportStatus; delay: string } }) =>
        Promise.resolve({
          ...baseReport,
          status: data.status,
          delay: data.delay,
        }),
      ),
    },
    reportVote: {
      findMany: jest.fn().mockResolvedValue([]),
    },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: TEST_SECRET })],
        }),
        ThrottlerModule.forRoot([
          {
            name: 'default',
            ttl: 60_000,
            limit: 100,
          },
        ]),
        PrismaModule,
        RealtimeModule,
        AuthModule,
        ReportsModule,
      ],
      providers: [
        AppService,
        {
          provide: APP_GUARD,
          useClass: AppThrottlerGuard,
        },
      ],
      controllers: [AppController],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.set('trust proxy', 1);
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    const jwtService = moduleRef.get(JwtService);
    authorToken = await jwtService.signAsync({
      sub: authorUser.id,
      email: authorUser.email,
    });
    otherToken = await jwtService.signAsync({
      sub: otherUser.id,
      email: otherUser.email,
    });
    adminToken = await jwtService.signAsync({
      sub: adminUser.id,
      email: adminUser.email,
    });
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('returns 403 when a non-author non-ADMIN attempts to change report status', async () => {
    const res = await request(app.getHttpServer())
      .patch('/reports/rep-1/status')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ status: 'Resolved' })
      .expect(403);

    expect((res.body as { message?: string }).message).toContain(
      'Only the report author or an ADMIN',
    );
  });

  it('allows the report author to update status', async () => {
    const res = await request(app.getHttpServer())
      .patch('/reports/rep-1/status')
      .set('Authorization', `Bearer ${authorToken}`)
      .send({ status: 'Resolved' })
      .expect(200);

    expect(res.body).toMatchObject({
      id: 'rep-1',
      status: 'Resolved',
      delay: 'Cleared',
    });
  });

  it('allows an ADMIN user to update another user report status', async () => {
    const res = await request(app.getHttpServer())
      .patch('/reports/rep-1/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Monitoring' })
      .expect(200);

    expect(res.body).toMatchObject({
      id: 'rep-1',
      status: 'Monitoring',
    });
  });

  it('returns 404 when updating status of a missing report', async () => {
    await request(app.getHttpServer())
      .patch('/reports/missing-report/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Resolved' })
      .expect(404);
  });

  it('enforces 5 requests/minute rate limit (429) per X-Forwarded-For IP when trust proxy is enabled', async () => {
    const clientIp = '203.0.113.10';
    for (let i = 0; i < 5; i += 1) {
      await request(app.getHttpServer())
        .post('/auth/login')
        .set('X-Forwarded-For', clientIp)
        .send({ email: 'nobody@trafficflow.io', password: 'wrong-password' })
        .expect(401);
    }

    const throttled = await request(app.getHttpServer())
      .post('/auth/login')
      .set('X-Forwarded-For', clientIp)
      .send({ email: 'nobody@trafficflow.io', password: 'wrong-password' })
      .expect(429);

    expect((throttled.body as { message?: string }).message).toContain(
      'Too many requests',
    );

    // Different proxied visitor IP must still have its own independent quota
    await request(app.getHttpServer())
      .post('/auth/login')
      .set('X-Forwarded-For', '203.0.113.11')
      .send({ email: 'nobody@trafficflow.io', password: 'wrong-password' })
      .expect(401);
  });

  it('exempts GET /health from rate limiting and returns ok without DB calls', async () => {
    for (let i = 0; i < 10; i += 1) {
      const res = await request(app.getHttpServer())
        .get('/health')
        .set('X-Forwarded-For', '203.0.113.10')
        .expect(200);
      expect(res.body).toMatchObject({ status: 'ok' });
    }
  });

  it('fails fast with a clear message when DATABASE_URL or JWT_SECRET is missing', () => {
    expect(() => validateEnv({})).toThrow(
      'Missing required environment variable(s): DATABASE_URL, JWT_SECRET',
    );
    expect(() =>
      validateEnv({ DATABASE_URL: 'postgresql://localhost/db' }),
    ).toThrow('Missing required environment variable(s): JWT_SECRET');
    expect(() => validateEnv({ JWT_SECRET: 'secret' })).toThrow(
      'Missing required environment variable(s): DATABASE_URL',
    );
  });

  it('fails to initialize AuthModule when JWT_SECRET is missing', async () => {
    const previousSecret = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;

    try {
      await expect(
        Test.createTestingModule({
          imports: [
            ConfigModule.forRoot({
              isGlobal: true,
              ignoreEnvFile: true,
            }),
            PrismaModule,
            AuthModule,
          ],
        })
          .overrideProvider(PrismaService)
          .useValue(prismaMock)
          .compile(),
      ).rejects.toThrow('JWT_SECRET');
    } finally {
      if (previousSecret !== undefined) {
        process.env.JWT_SECRET = previousSecret;
      }
    }
  });
});
