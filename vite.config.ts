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
     * 不在构建开始时清空 `dist`：产物只留最新一版，但删旧放在整次构建写完之后
     * （`scripts/vite/assets.ts` 的 `closeBundle`）——中途清空等于构建期间站点取不到文件，
     * 构建失败时连旧版本也没了。旧标签页手里的 chunk 消失后先出提示、1 秒再整页重载，
     * 见 `@/utils/chunk-load` 与 `docs/bundling.md`。
     */
    emptyOutDir: false,
    /*
     * 第三方库按「多久才变一次」拆成独立 chunk：入口块里只剩 `src/` 的代码，
     * 改一行业务代码不必让浏览器把 React / Mantine / router 一起重下（它们的 hash 不动就命中缓存）。
     * 只拆外壳首屏就用到的那几组，其余依赖（Markdown 解析栈等）仍跟着自己的懒加载页走——
     * 拆成一个大 vendor 会把只在开预览时才用的库塞进首屏。组名即 chunk 名，体积对照见 `docs/bundling.md`。
     */
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 100,
            },
            {
              name: 'vendor-router',
              test: /node_modules[\\/]react-router/,
              priority: 90,
            },
            {
              name: 'vendor-mantine',
              test: /node_modules[\\/](@mantine|@tabler)[\\/]/,
              priority: 80,
            },
          ],
        },
      },
    },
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
