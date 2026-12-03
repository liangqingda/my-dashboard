#!/usr/bin/env node
/*
 * dashboard.com 的本地入口（两个特权端口，需要 root 运行）：
 *
 * - 443：纯 TCP 转发到 vite preview（默认 127.0.0.1:4173，TLS 在 preview 侧终止）。
 *   必须是 https——http 打开自定义域名不算安全上下文，`crypto.randomUUID`、
 *   `navigator.clipboard` 这类 API 会直接缺失（dev 的 localhost 恰好安全，所以
 *   只在构建产物上暴露）。
 * - 80：一律 301 到 https，浏览器敲裸域名也落进安全上下文。
 *
 * 转发只在 TCP 层搬运，不改写 Host / Origin 头，preview 与 agent 的校验口径都不受影响。
 */
import http from 'node:http';
import net from 'node:net';

const HOST = '127.0.0.1';
const HTTPS_PORT = 443;
const HTTP_PORT = 80;
const SITE_HOST = 'dashboard.com';

/* 兼容旧 plist（曾传 `80 4173`）：只认大于 1024 的那个当目标端口 */
const targetPort =
  process.argv
    .slice(2)
    .map(Number)
    .filter((port) => Number.isFinite(port) && port > 1024)
    .at(0) ?? 4173;

const tlsForwarder = net.createServer((client) => {
  const upstream = net.connect(targetPort, HOST);

  client.pipe(upstream).pipe(client);
  client.on('error', () => upstream.destroy());
  upstream.on('error', () => client.destroy());
});

tlsForwarder.listen(HTTPS_PORT, HOST, () => {
  console.log(`forwarding ${HOST}:${HTTPS_PORT} -> ${HOST}:${targetPort} (tls)`);
});

const redirector = http.createServer((req, res) => {
  res.writeHead(301, { Location: `https://${SITE_HOST}${req.url ?? '/'}` });
  res.end();
});

redirector.listen(HTTP_PORT, HOST, () => {
  console.log(`redirecting ${HOST}:${HTTP_PORT} -> https://${SITE_HOST}`);
});