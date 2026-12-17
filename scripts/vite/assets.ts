import path from 'node:path';

import type { Plugin, ResolvedConfig } from 'vite';

import { pruneExpiredAssets } from '../../server/shared/assets.ts';

/**
 * 构建产物清理插件。
 *
 * 每次构建结束清理过期文件，不另起定时任务。
 */
export const assets = (): Plugin => {
  let distDir = '';
  let logger: ResolvedConfig['logger'] | null = null;

  return {
    name: 'app-assets',
    configResolved(config) {
      distDir = path.resolve(config.root, config.build.outDir);
      logger = config.logger;
    },
    closeBundle() {
      if (!distDir) {
        return;
      }

      let removed: string[] = [];

      try {
        removed = pruneExpiredAssets(distDir, Date.now());
      } catch (error) {
        logger?.warn(
          `[assets] 清理过期产物失败：${error instanceof Error ? error.message : String(error)}`,
        );
      }

      if (removed.length > 0) {
        logger?.info(`[assets] 清理过期产物 ${removed.length} 个`);
      }
    },
  };
};
