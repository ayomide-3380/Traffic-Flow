import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { UsersModule } from './users.module';

describe('PATCH /users/me', () => {
  let app: INestApplication<App>;
  let accessToken: string;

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

  const prismaMock = {
    user: {
      findUnique: jest.fn().mockResolvedValue(mockSafeUser),
      update: jest.fn().mockImplementation(({ data }) =>
        Promise.resolve({
          ...mockSafeUser,
          ...data,
        }),
      ),
    },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'test-only-jwt-secret-users-spec' })],
        }),
        PrismaModule,
        AuthModule,
        UsersModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    const jwtService = moduleRef.get(JwtService);
    accessToken = await jwtService.signAsync({
      sub: mockSafeUser.id,
      email: mockSafeUser.email,
    });
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('rejects unauthenticated PATCH /users/me with 401', async () => {
    await request(app.getHttpServer())
      .patch('/users/me')
      .send({ name: 'New Name' })
      .expect(401);
  });

  it('updates allowed fields for an authenticated user', async () => {
    const res = await request(app.getHttpServer())
      .patch('/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: '  Updated Operator  ',
        mapStyle: 'Satellite',
        pushNotifs: false,
        delayThresh: 30,
      })
      .expect(200);

    expect(res.body).toMatchObject({
      id: 'user-1',
      name: 'Updated Operator',
      mapStyle: 'Satellite',
      pushNotifs: false,
      delayThresh: 30,
    });
  });

  it('rejects non-whitelisted fields (e.g. plan, role) and invalid values with 400', async () => {
    await request(app.getHttpServer())
      .patch('/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ plan: 'Premium Fleet' })
      .expect(400);

    await request(app.getHttpServer())
      .patch('/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ mapStyle: 'Dark' })
      .expect(400);

    await request(app.getHttpServer())
      .patch('/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ delayThresh: 90 })
      .expect(400);
  });
});
