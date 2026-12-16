import { existsSync, readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import express from 'express';

import { createApi } from './app.ts';
import { closeDbPools } from './databases/db.ts';
import { warmFileHelpers } from './files/files.ts';
import { serveAsset } from './shared/assets.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const dev = process.argv.includes('--dev');
const port = Number(process.env.DASHBOARD_PORT ?? (dev ? 4174 : 4173));
const cert = path.join(root, '.certs', 'dashboard.com.pem');
const key = path.join(root, '.certs', 'dashboard.com-key.pem');
const tls = !dev && existsSync(cert) && existsSync(key);
const app = express();

app.disable('x-powered-by');

// 限制 Host，避免本机接口被 DNS 重绑定访问。
app.use((req, res, next) => {
  const host = req.hostname.toLowerCase();

  if (!['localhost', '127.0.0.1', '[::1]', 'dashboard.com'].includes(host)) {
    res.status(403).json({ message: '不允许的主机' });

    return;
  }

  next();
});

app.use(createApi(root, dev ? 'dev' : 'preview'));
warmFileHelpers();

if (!dev) {
  const dist = path.join(root, 'dist');

  app.use((req, res, next) => serveAsset(dist, req, res, next));
  app.use(
    express.static(dist, {
      setHeaders: (res) => res.setHeader('Cache-Control', 'no-cache'),
    }),
  );
  app.get('/{*path}', (req, res, next) => {
    if (req.path.startsWith('/api/') || path.extname(req.path)) {
      next();

      return;
    }

    res.sendFile(path.join(dist, 'index.html'));
  });
}

app.use((_req, res) => {
  res.status(404).json({ message: '接口或文件不存在' });
});

const server = tls
  ? https.createServer(
      { cert: readFileSync(cert), key: readFileSync(key) },
      app,
    )
  : http.createServer(app);

server.listen(port, '127.0.0.1', () => {
  process.stdout.write(
    `Dashboard API ${tls ? 'https' : 'http'}://127.0.0.1:${port}\n`,
  );
});

const shutdown = () => {
  server.close(() => {
    void closeDbPools();
  });
};

process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
