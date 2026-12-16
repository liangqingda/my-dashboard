import type { Plugin } from 'vite';

import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const techNotesSnapshot = (root: string): Plugin => {
  const repoDir =
    process.env.TECH_REPO_DIR ?? path.resolve(root, '..', 'learn-tech');
  const INDEX_FILE = 'tech-notes.index.json';
  const BODY_DIR = 'tech-notes';
  const indexPath = path.join(repoDir, 'dist', INDEX_FILE);
  const readIndex = async (): Promise<{ records?: Array<{ note?: string }> }> =>
    JSON.parse(await readFile(indexPath, 'utf-8')) as {
      records?: Array<{ note?: string }>;
    };
  const isNotePath = (value: string): boolean =>
    value.startsWith('notes/') &&
    value.endsWith('.md') &&
    !value.includes('..');

  return {
    name: 'techNotes-snapshot',
    apply: 'build',
    async buildStart() {
      // 构建产物整份来自记录仓库：索引缺失就停下，别把空快照发布出去
      const index = await readIndex();

      this.emitFile({
        type: 'asset',
        fileName: INDEX_FILE,
        source: JSON.stringify(index),
      });

      for (const record of index.records ?? []) {
        const note = record.note;

        if (!note || !isNotePath(note)) {
          continue;
        }

        try {
          this.emitFile({
            type: 'asset',
            fileName: `${BODY_DIR}/${path.basename(note)}`,
            source: await readFile(path.join(repoDir, note), 'utf-8'),
          });
        } catch {
          // 单篇缺失不拦整次构建：索引里 exists=false 已经能看出来
        }
      }
    },
  };
};
