import { existsSync } from 'node:fs';
import type { IncomingMessage } from 'node:http';
import net from 'node:net';
import path from 'node:path';

import { Router } from 'express';

import type { RuntimeInfo } from '../src/contracts/services.ts';

const isPortOpen = (port: number): Promise<boolean> =>
  new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port });
    const settle = (open: boolean) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(open);
    };

    socket.setTimeout(300);
    socket.once('connect', () => settle(true));
    socket.once('timeout', () => settle(false));
    socket.once('error', () => settle(false));
  });

const requestOrigin = (req: IncomingMessage): string => {
  const host = req.headers[':authority'] ?? req.headers.host;
  const secure = (req.socket as { encrypted?: boolean }).encrypted === true;

  return host ? `${secure ? 'https' : 'http'}://${host}` : '';
};

export const runtime = (root: string, mode: 'dev' | 'preview'): Router => {
  const router = Router();

  router.get('/api/capabilities', (_req, res) => {
    res
      .set('Cache-Control', 'no-store')
      .json({ local: true, platform: process.platform });
  });

  router.get('/api/runtime', async (req, res) => {
    const [httpsPort, httpPort] = await Promise.all([
      isPortOpen(443),
      isPortOpen(80),
    ]);
    const origin = requestOrigin(req);
    const url = new URL(origin || 'http://localhost');

    res.set('Cache-Control', 'no-store').json({
      host: {
        mode,
        port: Number(url.port || (url.protocol === 'https:' ? 443 : 80)),
        https: url.protocol === 'https:',
        origin,
      },
      entry: {
        domain: 'dashboard.com',
        httpsPort,
        httpPort,
        certificate: ['dashboard.com.pem', 'dashboard.com-key.pem'].every(
          (name) => existsSync(path.join(root, '.certs', name)),
        ),
      },
    } satisfies RuntimeInfo);
  });

  return router;
};
