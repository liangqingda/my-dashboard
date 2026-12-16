import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig, normalizePath } from 'vite';
import type { Plugin } from 'vite';

import { databases } from './scripts/server/databases/db.ts';
import { englishNotes } from './scripts/server/english/english-notes.ts';
import { englishRecords } from './scripts/server/english/english-records.ts';
import { files } from './scripts/server/files/files.ts';
import { govJobNotes } from './scripts/server/gov-job/gov-job-notes.ts';
import { techNotes } from './scripts/server/tech-notes/tech-notes.ts';
import { agentProxy } from './scripts/vite/agent-proxy.ts';
import { assets } from './scripts/vite/assets.ts';
import { buildVersion } from './scripts/vite/build-version.ts';
import { build } from './scripts/vite/build.ts';
import { capabilities } from './scripts/vite/capabilities.ts';
import { localAgent } from './scripts/vite/local-agent.ts';
import { runtime } from './scripts/vite/runtime.ts';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const srcDir = normalizePath(path.resolve(rootDir, 'src'));

/*
 * preview 的 HTTPS：证书放 `.certs/`（不入库），由 `scripts/install-port-forward.sh`
 * 的说明生成。必须走 https——http 打开自定义域名不算安全上下文，`crypto.randomUUID`、
 * `navigator.clipboard` 这类 API 直接缺失；dev 的 localhost 恰好安全，所以只在
 * dashboard.com 上暴露。证书缺失时退回 http，保证 clone 下来能直接跑。
 */
const certKeyPath = path.join(rootDir, '.certs', 'dashboard.com-key.pem');
const certPath = path.join(rootDir, '.certs', 'dashboard.com.pem');
const previewHttps =
  existsSync(certKeyPath) && existsSync(certPath)
    ? { key: readFileSync(certKeyPath), cert: readFileSync(certPath) }
    : undefined;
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
    capabilities(),
    runtime(rootDir),
    build(rootDir),
    // 构建标识 / 版本端点，以及产物托管口径（404 + 长缓存 + 过期清理）
    buildVersion(),
    assets(),
    englishNotes(rootDir),
    englishRecords(rootDir),
    govJobNotes(rootDir),
    techNotes(rootDir),
    localAgent(rootDir),
    files(),
    databases(),
    implicitScssModules(),
    react(),
    // 放最后：前面几个插件先应答自己的 /api 路径，剩下的才转发给本机 agent
    agentProxy(),
  ],
  resolve: {
    alias: {
      '@': srcDir,
    },
  },
  server: {
    port: 3000,
    strictPort: true,
    // 本机服务 agent（agent/server.mjs，默认 8787）
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 4173,
    strictPort: true,
    // 显式绑 IPv4：默认的 localhost 会解析成 ::1，与 /etc/hosts 里的 127.0.0.1 对不上
    host: '127.0.0.1',
    https: previewHttps,
    /*
     * 本机自定义域名：/etc/hosts 里把 dashboard.com 指向 127.0.0.1，443 由
     * scripts/port-forward.mjs 转到 4173，80 直接 301 到 https。Vite 默认拦截
     * 非 localhost 的 Host，必须显式放行。
     */
    allowedHosts: ['dashboard.com'],
  },
});
