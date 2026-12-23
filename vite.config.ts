import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig, normalizePath } from 'vite';
import type { Plugin } from 'vite';

import { englishNotesSnapshot } from './scripts/vite/snapshots/english-notes-snapshot.ts';
import { englishRecordsSnapshot } from './scripts/vite/snapshots/english-records-snapshot.ts';
import { govJobNotesSnapshot } from './scripts/vite/snapshots/gov-job-notes-snapshot.ts';
import { studyNotesSnapshot } from './scripts/vite/snapshots/study-notes-snapshot.ts';
import { techNotesSnapshot } from './scripts/vite/snapshots/tech-notes-snapshot.ts';
import { assets } from './scripts/vite/assets.ts';
import { buildVersion } from './scripts/vite/build-version.ts';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const srcDir = normalizePath(path.resolve(rootDir, 'src'));

const scssExtension = '.scss';
const scssModuleExtension = '.module.scss';
const scssModuleQuery = 'implicit-scss-module';
const scssModuleIdSuffix = `${scssModuleExtension}?${scssModuleQuery}`;

const toScssModuleId = (filePath: string) => {
  const normalizedPath = normalizePath(filePath);

  return `${normalizedPath.slice(0, -scssExtension.length)}${scssModuleIdSuffix}`;
};

const toScssSourceFile = (id: string) => {
  const normalizedId = normalizePath(id);

  if (!normalizedId.endsWith(scssModuleIdSuffix)) {
    return null;
  }

  return `${normalizedId.slice(0, -scssModuleIdSuffix.length)}${scssExtension}`;
};

const shouldUseScssModule = (filePath: string) => {
  const normalizedPath = normalizePath(filePath);

  return (
    normalizedPath.startsWith(`${srcDir}/`) &&
    normalizedPath.endsWith(scssExtension) &&
    !normalizedPath.endsWith(scssModuleExtension) &&
    !normalizedPath.endsWith('/global.scss')
  );
};

const implicitScssModules = (): Plugin => ({
  name: 'implicit-scss-modules',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    if (
      !importer ||
      !source.endsWith(scssExtension) ||
      source.endsWith(scssModuleExtension)
    ) {
      return null;
    }

    const resolved = await this.resolve(source, importer, {
      ...options,
      skipSelf: true,
    });

    if (!resolved || !shouldUseScssModule(resolved.id)) {
      return null;
    }

    return toScssModuleId(resolved.id);
  },
  async load(id) {
    const sourceFile = toScssSourceFile(id);

    if (!sourceFile) {
      return null;
    }

    this.addWatchFile(sourceFile);

    return readFile(sourceFile, 'utf-8');
  },
  handleHotUpdate(context) {
    if (!shouldUseScssModule(context.file)) {
      return;
    }

    const module = context.server.moduleGraph.getModuleById(
      toScssModuleId(context.file),
    );

    if (!module) {
      return;
    }

    return [module];
  },
});

// https://vite.dev/config/
export default defineConfig({
  build: {
    /*
     * 不清空 `dist/assets`：构建按内容重算文件名并整体换一遍 `index.html`，
     * 旧文件一删，已经打开的标签页切页时就请求不到自己的 chunk。
     * 过期产物由 `scripts/vite/assets.ts` 按时间清理（保留 3 天）。
     */
    emptyOutDir: false,
  },
  css: {
    modules: {
      localsConvention: 'camelCaseOnly',
    },
  },
  plugins: [
    englishNotesSnapshot(rootDir),
    englishRecordsSnapshot(rootDir),
    govJobNotesSnapshot(rootDir),
    techNotesSnapshot(rootDir),
    studyNotesSnapshot(rootDir, 'study'),
    studyNotesSnapshot(rootDir, 'grammar'),
    buildVersion(),
    assets(),
    implicitScssModules(),
    react(),
  ],
  resolve: {
    alias: {
      '@': srcDir,
    },
  },
  server: {
    port: 3000,
    strictPort: true,
    // 独立 Node.js API 服务
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4174',
        changeOrigin: false,
      },
    },
  },

});
