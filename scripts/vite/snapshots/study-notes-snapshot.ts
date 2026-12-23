import type { Plugin, ResolvedConfig } from 'vite';

import { readdir, rm } from 'node:fs/promises';
import path from 'node:path';

import type { StudyDirectory } from '../../../src/contracts/study.ts';
import { studyRepoDir } from '../../../server/study/study-notes.ts';
import {
  buildStudyIndex,
  readStudyNote,
} from '../../../server/study/study-notes-index.ts';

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

/** 按来源分别生成 <目录>.index.json 和保留仓库相对路径的正文。 */
export const studyNotesSnapshot = (root: string, directory: StudyDirectory): Plugin => {
  const repoDir = studyRepoDir(root, directory);

  /** 这次真正落进 `dist/` 的正文，用来清掉上一版留下的同名目录里已删除的篇目 */
  const emitted = new Set<string>();
  let outDir = path.resolve(root, 'dist');

  return {
    name: `${directory}-snapshot`,
    apply: 'build',
    configResolved(config: ResolvedConfig) {
      outDir = path.resolve(root, config.build.outDir);
    },
    async buildStart() {
      emitted.clear();

      const index = await buildStudyIndex(repoDir, directory);

      this.emitFile({
        type: 'asset',
        fileName: `${directory}.index.json`,
        source: JSON.stringify(index),
      });

      for (const record of index.records) {
        try {
          const source = await readStudyNote(repoDir, directory, record.path);

          if (source === null) {
            continue;
          }

          this.emitFile({
            type: 'asset',
            fileName: record.path,
            source,
          });
          emitted.add(record.path);
        } catch {
          // 单篇缺失不拦整次构建：列表里点开时再报那一篇读不到
        }
      }
    },
    /*
     * 构建不清空 `dist`（见 `vite.config.ts` 的 `emptyOutDir`），所以笔记被删 / 改名后
     * 旧正文仍会被静态托管读到。每个来源只清理自己的快照目录
     * 下这次没产出的 `.md` 删掉，空目录一并收走，别碰别的产物。
     */
    async closeBundle() {
      const base = path.join(outDir, directory);
      const files = await listFiles(base);

      for (const file of files) {
        const relative = `${directory}/${file}`;

        if (file.endsWith('.md') && !emitted.has(relative)) {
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
