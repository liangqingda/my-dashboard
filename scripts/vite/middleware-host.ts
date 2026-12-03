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