import http from 'node:http';

import type { Plugin } from 'vite';

import type { MiddlewareHost } from './middleware-host.ts';

/** 本机 agent 的监听地址：与 dev server 的 `server.proxy` 目标保持同一个 */
const AGENT_HOST = '127.0.0.1';
const AGENT_PORT = 8787;

/**
 * 把 `/api` 转发给本机 agent，只挂 preview。
 *
 * dev 有 `server.proxy`，preview 没有这层配置——不补的话构建产物一打开服务页就整片 404。
 * 挂载顺序放在插件数组最后：前面的 `/api/files`、`/api/english/*`、`/api/capabilities`
 * 已经各自应答，剩下的才是 agent 的接口。
 */
const attachProxy = (server: MiddlewareHost): void => {
  server.middlewares.use('/api', (req, res) => {
    const upstreamRequest = http.request(
      {
        headers: {
          ...req.headers,
          host: `${AGENT_HOST}:${AGENT_PORT}`,
        },
        host: AGENT_HOST,
        method: req.method,
        // connect 已剥掉 `/api` 前缀，这里拼回去才是 agent 认得的路径
        path: `/api${req.url ?? '/'}`,
        port: AGENT_PORT,
      },
      (upstream) => {
        res.writeHead(upstream.statusCode ?? 502, upstream.headers);
        upstream.pipe(res);
      },
    );

    upstreamRequest.on('error', () => {
      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ message: '本机 agent 没有运行，服务状态读不到' }));
    });

    req.pipe(upstreamRequest);
  });
};

/**
 * preview 专用的 agent 转发。
 *
 * 只实现 `configurePreviewServer`：dev 侧继续用 `server.proxy`，
 * 两边不叠加，免得同一个请求被转发两次。
 */
export const agentProxy = (): Plugin => ({
  name: 'agent-proxy',
  configurePreviewServer: attachProxy,
});