import path from 'node:path';

import type { Plugin, ResolvedConfig } from 'vite';

import { pruneStaleAssets } from '../../server/shared/assets.ts';

/**
 * 构建产物清理插件。
 *
 * 整次构建写完之后，把上一版留在 `dist/assets` 里的文件删掉，只留这一版的产物。
 * 不另起定时任务；构建中途不删（`emptyOutDir` 保持 `false`），万一这次构建失败，站点还是旧的。
 */
export const assets = (): Plugin => {
  let distDir = '';
  let buildStartedAt = 0;
  let logger: ResolvedConfig['logger'] | null = null;

  return {
    name: 'app-assets',
    configResolved(config) {
      distDir = path.resolve(config.root, config.build.outDir);
      logger = config.logger;
    },
    buildStart() {
      buildStartedAt = Date.now();
    },
    closeBundle() {
      if (!distDir || buildStartedAt === 0) {
        return;
      }

      let removed: string[] = [];

      try {
        removed = pruneStaleAssets(distDir, buildStartedAt);
      } catch (error) {
        logger?.warn(
          `[assets] 清理旧产物失败：${error instanceof Error ? error.message : String(error)}`,
        );
      }

      if (removed.length > 0) {
        logger?.info(`[assets] 清理旧产物 ${removed.length} 个`);
      }
    },
  };
};
