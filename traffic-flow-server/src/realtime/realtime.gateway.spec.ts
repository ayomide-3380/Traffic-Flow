import 'reflect-metadata';
import { GATEWAY_OPTIONS, MESSAGE_MAPPING_METADATA } from '@nestjs/websockets/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { getCorsOrigins } from '../config/cors.config';
import { RealtimeGateway } from './realtime.gateway';
import { RealtimeService } from './realtime.service';
import { REALTIME_EVENTS } from './realtime.types';

describe('RealtimeGateway & RealtimeService', () => {
  let gateway: RealtimeGateway;
  let service: RealtimeService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RealtimeGateway, RealtimeService],
    }).compile();

    gateway = module.get<RealtimeGateway>(RealtimeGateway);
    service = module.get<RealtimeService>(RealtimeService);
  });

  it('configures CORS with the same non-wildcard origins as the HTTP API', () => {
    const gatewayOptions = Reflect.getMetadata(
      GATEWAY_OPTIONS,
      RealtimeGateway,
    ) as {
      cors?: {
        origin?: (
          origin: string | undefined,
          cb: (err: Error | null, allow?: boolean) => void,
        ) => void;
        credentials?: boolean;
      };
    };

    expect(gatewayOptions?.cors?.credentials).toBe(true);
    expect(typeof gatewayOptions?.cors?.origin).toBe('function');

    const prevCors = process.env.CORS_ORIGIN;
    const prevEnv = process.env.NODE_ENV;
    process.env.CORS_ORIGIN = 'https://app.example.com, https://admin.example.com';
    process.env.NODE_ENV = 'development';

    try {
      expect(getCorsOrigins()).toEqual([
        'https://app.example.com',
        'https://admin.example.com',
        'http://localhost:5173',
        'http://localhost:4173',
      ]);

      const checkOrigin = gatewayOptions.cors!.origin!;
      checkOrigin('https://app.example.com', (err, allow) => {
        expect(err).toBeNull();
        expect(allow).toBe(true);
      });
      checkOrigin('http://localhost:5173', (err, allow) => {
        expect(err).toBeNull();
        expect(allow).toBe(true);
      });
      checkOrigin('https://evil.example.com', (err, allow) => {
        expect(err).toBeNull();
        expect(allow).toBe(false);
      });
    } finally {
      if (prevCors === undefined) delete process.env.CORS_ORIGIN;
      else process.env.CORS_ORIGIN = prevCors;
      if (prevEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevEnv;
    }
  });

  it('does not expose any @SubscribeMessage handlers on the gateway', () => {
    const proto = RealtimeGateway.prototype;
    const propertyNames = Object.getOwnPropertyNames(proto).filter(
      (name) => name !== 'constructor',
    );

    for (const name of propertyNames) {
      const descriptor = Object.getOwnPropertyDescriptor(proto, name);
      if (typeof descriptor?.value !== 'function') {
        continue;
      }
      const hasMessageMapping = Reflect.getMetadata(
        MESSAGE_MAPPING_METADATA,
        descriptor.value,
      ) as unknown;
      expect(hasMessageMapping).toBeUndefined();
    }
  });

  it('broadcasts presence:count when clients connect and disconnect', () => {
    const socketsMap = new Map<string, unknown>();
    const emitMock = jest.fn();
    gateway.server = {
      emit: emitMock,
      sockets: {
        sockets: socketsMap,
      },
    } as unknown as RealtimeGateway['server'];

    socketsMap.set('socket-1', {});
    gateway.handleConnection();
    expect(emitMock).toHaveBeenCalledWith(REALTIME_EVENTS.PRESENCE_COUNT, {
      count: 1,
    });

    socketsMap.set('socket-2', {});
    gateway.handleConnection();
    expect(emitMock).toHaveBeenLastCalledWith(REALTIME_EVENTS.PRESENCE_COUNT, {
      count: 2,
    });

    socketsMap.delete('socket-1');
    gateway.handleDisconnect();
    expect(emitMock).toHaveBeenLastCalledWith(REALTIME_EVENTS.PRESENCE_COUNT, {
      count: 1,
    });
  });

  it('catches gateway emit errors in RealtimeService so REST requests never fail', () => {
    jest.spyOn(gateway, 'emit').mockImplementation(() => {
      throw new Error('Socket transport error');
    });

    expect(() =>
      service.emit(REALTIME_EVENTS.REPORT_CREATED, { id: 'rep-1' }),
    ).not.toThrow();
  });
});
