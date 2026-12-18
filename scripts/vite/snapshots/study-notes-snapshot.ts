import type { Plugin, ResolvedConfig } from 'vite';

import { readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import {
  buildStudyIndex,
  isStudyPath,
} from '../../../server/tech-notes/study-notes-index.ts';

/** 递归列出目录下的文件（相对 `base`），目录不存在就当空 */
const listFiles = async (dir: string, base = dir): Promise<string[]> => {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const files: string[] = [];

  for (const entry of entries) {
    const absolute = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      files.push(...(await listFiles(absolute, base)));

      continue;
    }

    files.push(path.relative(base, absolute).split(path.sep).join('/'));
  }

  return files;
};

/**
 * 学习笔记的构建快照：索引落成 `study.index.json`，每篇正文按 `study/<领域>/<slug>.md`
 * 原路径落一份，纯静态托管时前端不用本机接口也能读到。
 *
 * 与记录仓库的 `dist/` 无关——`study/` 目录里的东西不经过 `export_index.py`，
 * 构建时现扫一遍即可；目录还没有时就是空索引，不拦构建。
 */
export const studyNotesSnapshot = (root: string): Plugin => {
  const repoDir =
    process.env.TECH_REPO_DIR ?? path.resolve(root, '..', 'learn-tech');

  /** 这次真正落进 `dist/` 的正文，用来清掉上一版留下的同名目录里已删除的篇目 */
  const emitted = new Set<string>();
  let outDir = path.resolve(root, 'dist');

  return {
    name: 'studyNotes-snapshot',
    apply: 'build',
    configResolved(config: ResolvedConfig) {
      outDir = path.resolve(root, config.build.outDir);
    },
    async buildStart() {
      emitted.clear();

      const index = await buildStudyIndex(repoDir);

      this.emitFile({
        type: 'asset',
        fileName: 'study.index.json',
        source: JSON.stringify(index),
      });

      for (const record of index.records) {
        if (!isStudyPath(record.path)) {
          continue;
        }

        try {
          this.emitFile({
            type: 'asset',
            fileName: record.path,
            source: await readFile(path.join(repoDir, record.path), 'utf-8'),
          });
          emitted.add(record.path);
        } catch {
          // 单篇缺失不拦整次构建：列表里点开时再报那一篇读不到
        }
      }
    },
    /*
     * 构建不清空 `dist`（见 `vite.config.ts` 的 `emptyOutDir`），所以笔记被删 / 改名后
     * 旧正文会一直躺在 `dist/study/` 里被静态托管读到。这里只收自己这一亩：`dist/study/`
     * 下这次没产出的 `.md` 删掉，空目录一并收走，别碰别的产物。
     */
    async closeBundle() {
      const base = path.join(outDir, 'study');
      const files = await listFiles(base);

      for (const file of files) {
        const relative = `study/${file}`;

        if (!emitted.has(relative)) {
          await rm(path.join(base, file), { force: true });
        }
      }

      const dirs = await readdir(base, { withFileTypes: true }).catch(() => []);

      for (const dir of dirs) {
        if (!dir.isDirectory()) {
          continue;
        }

        const children = await listFiles(path.join(base, dir.name));

        if (children.length === 0) {
          await rm(path.join(base, dir.name), { force: true, recursive: true });
        }
      }
    },
  };
};
