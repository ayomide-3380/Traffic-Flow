import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AuthModule } from '../auth/auth.module';
import { CommentsModule } from '../comments/comments.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { ReportsModule } from './reports.module';

describe('Public browse vs authenticated contribution guards', () => {
  let app: INestApplication<App>;

  const prismaMock = {
    user: { findUnique: jest.fn() },
    report: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockResolvedValue({
        id: 'rep-1',
        isDemo: false,
        createdAt: new Date(),
      }),
    },
    reportVote: { findMany: jest.fn().mockResolvedValue([]) },
    comment: { findMany: jest.fn().mockResolvedValue([]) },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'test-only-jwt-secret-access-spec' })],
        }),
        PrismaModule,
        AuthModule,
        ReportsModule,
        CommentsModule,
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
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('allows anonymous browsing on GET /reports and GET /reports/:id/comments', async () => {
    await request(app.getHttpServer()).get('/reports').expect(200);
    await request(app.getHttpServer())
      .get('/reports/rep-1/comments')
      .expect(200);
  });

  it('blocks anonymous contributions with 401 Unauthorized', async () => {
    await request(app.getHttpServer())
      .post('/reports')
      .send({
        type: 'Accident',
        location: 'I-95 North',
        desc: 'Lane blocked',
        severity: 'SEVERE',
      })
      .expect(401);

    await request(app.getHttpServer())
      .patch('/reports/rep-1/status')
      .send({ status: 'Resolved' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/reports/rep-1/vote')
      .send({ direction: 1 })
      .expect(401);

    await request(app.getHttpServer())
      .post('/reports/rep-1/comments')
      .send({ text: 'Traffic clearing' })
      .expect(401);
  });
});
