#!/usr/bin/env node
// 把 127.0.0.1:80 转发到 vite preview 的 127.0.0.1:4173，让 dashboard.com 不用带端口。
// 纯 TCP 层转发，不改写 Host / Origin 头，preview 与 agent 的校验口径都不受影响。
// 80 是特权端口，需要 sudo 运行；vite 本身仍以普通用户身份跑在 4173。
import net from 'node:net';

const listenPort = Number(process.argv[2] ?? 80);
const targetPort = Number(process.argv[3] ?? 4173);

const server = net.createServer((client) => {
  const upstream = net.connect(targetPort, '127.0.0.1');

  client.pipe(upstream).pipe(client);
  client.on('error', () => upstream.destroy());
  upstream.on('error', () => client.destroy());
});

server.listen(listenPort, '127.0.0.1', () => {
  console.log(`forwarding 127.0.0.1:${listenPort} -> 127.0.0.1:${targetPort}`);
});