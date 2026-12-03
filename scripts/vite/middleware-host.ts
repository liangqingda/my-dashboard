import type { IncomingMessage } from 'node:http';

import type { PreviewServer, ViteDevServer } from 'vite';

/**
 * dev 与 preview 两套服务器的共同挂载面。
 *
 * 两边暴露的是同一个 connect 实例（`middlewares`）与同一份 `config`，
 * 插件把挂载逻辑写成接受这个联合类型的函数，就能同时挂到两个钩子上，
 * 不用为生产模式再抄一份中间件。
 */
export type MiddlewareHost = ViteDevServer | PreviewServer;

/**
 * 把一段挂载逻辑同时挂到 dev 与 preview。
 *
 * 两个钩子的参数类型不同，所以回调按并集标注：并集是更宽的类型，
 * 赋给任何一边都安全（函数参数逆变），不必为生产模式再抄一份中间件。
 *
 * @param hook 接收服务器、注册中间件的函数
 * @returns 可直接展开进插件对象的两条钩子
 */
export const bothServers = <Hook extends (server: MiddlewareHost) => unknown>(
  hook: Hook,
): { configureServer: Hook; configurePreviewServer: Hook } => ({
  configureServer: hook,
  configurePreviewServer: hook,
});

/**
 * 请求是否来自当前站点自己（写接口的 CSRF 校验）。
 *
 * 只比 Origin 与 Host 的主机名，**不写死协议**：本机既有 http（dev 的 3000、
 * 老的 4173）也有 https（dashboard.com），写死 `http://` 会让 https 下的所有
 * POST 一律 403——表现成「点按钮就报读取失败」。
 *
 * @param req 中间件拿到的请求
 * @returns Origin 与 Host 主机名一致时为 true
 */
export const isSameOrigin = (req: IncomingMessage): boolean => {
  const headers = req.headers as Record<string, string | string[] | undefined>;
  // HTTP/2 把主机名放在 `:authority` 伪头上，Node 的兼容层不会补一份 headers.host
  const rawHost = headers[':authority'] ?? headers.host;
  const rawOrigin = headers.origin;
  const host = Array.isArray(rawHost) ? rawHost[0] : rawHost;
  const origin = Array.isArray(rawOrigin) ? rawOrigin[0] : rawOrigin;

  if (typeof origin !== 'string' || typeof host !== 'string' || !host) {
    return false;
  }

  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
};