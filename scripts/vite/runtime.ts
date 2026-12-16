/**
 * 运行时信息端点：页面宿主的模式与端口、这次的访问来源，以及入口层
 * （443 转发、80 跳转、证书）是否就绪。
 *
 * 服务页的「运行时」条目读它。这些事实只有宿主进程自己知道（端口、https、
 * Host 白名单），agent 那边看不到，所以单独成一个插件，不塞进 capabilities：
 * 能力探测只在启动时问一次，这里是每次进页面 / 刷新都要取的最新状态。
 */

import { existsSync } from 'node:fs';
import type { IncomingMessage } from 'node:http';
import net from 'node:net';
import path from 'node:path';

import type { Plugin } from 'vite';

import type { RuntimeInfo } from '../../src/contracts/services.ts';

import { bothServers } from '../server/shared/middleware-host.ts';
import type { MiddlewareHost } from '../server/shared/middleware-host.ts';

/** 运行时端点：服务页读宿主与入口层状态 */
const RUNTIME_ROUTE = '/api/runtime';

/** 入口层两个端口：443 转发到 preview，80 一律 301 到 https */
const ENTRY_HTTPS_PORT = 443;
const ENTRY_HTTP_PORT = 80;

/** 端口探测上限：本机端口要么立刻拒连、要么立刻连通，超时按未监听处理 */
const PORT_PROBE_TIMEOUT_MS = 300;

/** preview 的证书与私钥（由 `scripts/install-port-forward.sh` 生成，不入库） */
const CERT_FILE_NAMES = ['dashboard.com.pem', 'dashboard.com-key.pem'];

/** 探测本机端口是否有人在监听 */
const isPortOpen = (port: number): Promise<boolean> =>
  new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port });

    const settle = (open: boolean) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(open);
    };

    socket.setTimeout(PORT_PROBE_TIMEOUT_MS);
    socket.once('connect', () => settle(true));
    socket.once('timeout', () => settle(false));
    socket.once('error', () => settle(false));
  });

/**
 * 这次挂载是 dev 还是 preview。
 *
 * 两个钩子拿到的是不同对象：dev server 带文件监听器（`watcher`），preview 没有。
 * 用这个形状差异区分，比再写一份只改初始值的挂载逻辑省一份重复。
 */
const resolveMode = (server: MiddlewareHost): 'dev' | 'preview' =>
  'watcher' in server ? 'dev' : 'preview';

/** 宿主监听端口：dev 读 `server.port`，preview 读 `preview.port` */
const resolvePort = (server: MiddlewareHost): number => {
  const { config } = server;
  const port =
    resolveMode(server) === 'dev' ? config.server.port : config.preview.port;

  return typeof port === 'number' ? port : 0;
};

/** 宿主是否以 https 提供服务：preview 只有 `.certs` 存在时才是 */
const resolveHttps = (server: MiddlewareHost): boolean => {
  const { config } = server;

  return Boolean(
    resolveMode(server) === 'dev' ? config.server.https : config.preview.https,
  );
};

/** 自定义域名：preview 的 Host 白名单首项，未配置为 null */
const resolveDomain = (server: MiddlewareHost): string | null => {
  const { allowedHosts } = server.config.preview;

  return Array.isArray(allowedHosts) && typeof allowedHosts[0] === 'string'
    ? allowedHosts[0]
    : null;
};

/**
 * 这次请求的访问来源。
 *
 * 页面可能是 `http://localhost:4173`，也可能是 `https://dashboard.com`
 * （443 在 TCP 层转发、TLS 在 preview 侧终止），只能取实际请求的头来判断。
 */
const resolveOrigin = (req: IncomingMessage): string => {
  const headers = req.headers as Record<string, string | string[] | undefined>;
  // HTTP/2 把主机名放在 `:authority` 伪头上，h2 下没有 headers.host
  const rawHost = headers[':authority'] ?? headers.host;
  const host = Array.isArray(rawHost) ? rawHost[0] : rawHost;

  if (typeof host !== 'string' || !host) {
    return '';
  }

  const secure = (req.socket as { encrypted?: boolean }).encrypted === true;

  return `${secure ? 'https' : 'http'}://${host}`;
};

/** 证书与私钥是否都在 `.certs/` 下（缺一个 https 都起不来） */
const hasCertificate = (root: string): boolean =>
  CERT_FILE_NAMES.every((name) => existsSync(path.join(root, '.certs', name)));

/**
 * 挂运行时端点。
 *
 * 端口探测在这里做而不是在前端：浏览器不提供「本机某端口是否在监听」的接口，
 * 而转发器是 root 跑的 launchd 进程，宿主进程能直接连一下 127.0.0.1 就知道。
 */
const attachRuntime =
  (root: string) =>
  (server: MiddlewareHost): void => {
    server.middlewares.use(RUNTIME_ROUTE, (req, res) => {
      if (req.method !== 'GET') {
        res.statusCode = 405;
        res.end(JSON.stringify({ message: '不支持的请求方法' }));

        return;
      }

      void (async () => {
        try {
          const [httpsPort, httpPort] = await Promise.all([
            isPortOpen(ENTRY_HTTPS_PORT),
            isPortOpen(ENTRY_HTTP_PORT),
          ]);

          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(
            JSON.stringify({
              host: {
                mode: resolveMode(server),
                port: resolvePort(server),
                https: resolveHttps(server),
                origin: resolveOrigin(req),
              },
              entry: {
                domain: resolveDomain(server),
                httpsPort,
                httpPort,
                certificate: hasCertificate(root),
              },
            } satisfies RuntimeInfo),
          );
        } catch (error) {
          res.statusCode = 500;
          res.end(
            JSON.stringify({
              message:
                error instanceof Error ? error.message : '读取运行时信息失败',
            }),
          );
        }
      })();
    });
  };

/**
 * 运行时信息插件。
 *
 * dev 与 preview 都挂：构建产物在 `https://dashboard.com` 上跑的也是 preview，
 * 两种情况页面看到的是同一份结构。
 *
 * @param root 仓库根目录，用于定位 `.certs/`
 */
export const runtime = (root: string): Plugin => ({
  name: 'app-runtime',
  ...bothServers(attachRuntime(root)),
});