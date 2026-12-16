import type { Plugin } from 'vite';

import type { MiddlewareHost } from '../server/shared/middleware-host.ts';

/** 能力端点：前端 `@/utils/app-mode` 探测它来判断宿主带不带本机中间件 */
const CAPABILITIES_ROUTE = '/api/capabilities';

/**
 * 挂能力端点。
 *
 * preview 也要挂：生产构建的前端不再看 `import.meta.env.DEV`，只认这个端点，
 * 两套启动方式行为才一致，以后套上桌面外壳也能直接复用。
 */
const attachCapabilities = (server: MiddlewareHost): void => {
  server.middlewares.use(CAPABILITIES_ROUTE, (req, res) => {
    if (req.method !== 'GET') {
      res.statusCode = 405;
      res.end(JSON.stringify({ message: '不支持的请求方法' }));

      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ local: true }));
  });
};

/**
 * 能力探测插件：只回答「这台宿主带不带本机中间件」，不做别的事。
 *
 * 单独成一个插件而不是塞进 `files`，是因为它要在两种服务器上都存在、
 * 且不依赖任何一个业务模块；前端只在启动时问一次。
 */
export const capabilities = (): Plugin => ({
  name: 'app-capabilities',
  configureServer: attachCapabilities,
  configurePreviewServer: attachCapabilities,
});