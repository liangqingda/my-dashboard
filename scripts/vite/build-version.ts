/**
 * 构建标识与版本端点。
 *
 * 两件事共用同一个值：
 *  1. `define` 把 `__BUILD_ID__` 打进前端包，懒加载兜底用它做「一版只重载一次」的去重键；
 *  2. 构建结束时把它写进 `dist/version.json`，页面回到前台时比一次，不一致就提示「有新版本」。
 *
 * 端点走静态文件而不是宿主中间件：preview 已经在托管 `dist`，多挂一条中间件只会多一份
 * 需要跟 `dist` 同步的状态。dev 没有 `dist`，才由这里直接回一个固定标识。
 */

import { writeFileSync } from 'node:fs';
import path from 'node:path';

import type { Plugin, ResolvedConfig } from 'vite';

/** 版本端点：前端按它判断手里的页面是不是旧版本 */
export const VERSION_ROUTE = '/version.json';

/** dev 下没有构建产物，固定标识让前端直接跳过提示 */
export const DEV_BUILD_ID = 'dev';

/** 构建标识取启动时刻的 36 进制：够短，且每次构建都不同 */
const createBuildId = (): string => Date.now().toString(36);

/**
 * 版本插件。
 *
 * `config` 钩子里定值而不是在插件工厂里：构建与 dev 走的是同一次求值，
 * `define` 注入的和最后写进 `version.json` 的必须是同一个字符串。
 */
export const buildVersion = (): Plugin => {
  let buildId = DEV_BUILD_ID;
  let resolved: ResolvedConfig | null = null;

  return {
    name: 'app-build-version',
    config(_config, env) {
      buildId = env.command === 'build' ? createBuildId() : DEV_BUILD_ID;

      return { define: { __BUILD_ID__: JSON.stringify(buildId) } };
    },
    configResolved(config) {
      resolved = config;
    },
    closeBundle() {
      if (!resolved) {
        return;
      }

      const outDir = path.resolve(resolved.root, resolved.build.outDir);

      writeFileSync(
        path.join(outDir, VERSION_ROUTE.slice(1)),
        `${JSON.stringify({ buildId })}\n`,
      );
    },
    configureServer(server) {
      server.middlewares.use(VERSION_ROUTE, (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify({ buildId }));
      });
    },
  };
};