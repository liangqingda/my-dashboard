import type { Plugin } from 'vite';

import { contractIssue, repoDirOf } from '../../../server/english/english-contract.ts';
import { NOTES_BODY_DIR, NOTES_INDEX_FILE } from '../../../server/english/english-notes.ts';
import {
  collectNoteSummaries,
  readCategoryConfig,
  readNote,
} from '../../../server/english/english-notes-store.ts';

export const englishNotesSnapshot = (root: string): Plugin => {
  const repoDir = repoDirOf(root);

  return {
    name: 'englishNotes-snapshot',
    apply: 'build',
    async buildStart() {
      // 构建产物整份来自记录仓库：契约对不上就把构建停下来，
      // 别把「读空了 / 读歪了」的快照发布出去
      const issue = await contractIssue(repoDir);

      if (issue !== null) {
        throw new Error(issue);
      }

      const summaries = await collectNoteSummaries(repoDir);

      // 首屏只读索引：分类清单 + 每篇摘要，不含正文
      this.emitFile({
        type: 'asset',
        fileName: NOTES_INDEX_FILE,
        source: JSON.stringify({
          categories: await readCategoryConfig(repoDir),
          notes: summaries,
        }),
      });

      // 正文按篇落成独立静态文件，打开哪篇取哪篇，不再整包下发
      for (const summary of summaries) {
        const note = await readNote(repoDir, summary.name);

        if (!note) {
          continue;
        }

        this.emitFile({
          type: 'asset',
          fileName: `${NOTES_BODY_DIR}/${summary.name}`,
          source: note.content,
        });
      }
    },
    // dev 与 preview 共用同一段挂载：构建产物同样要能读写笔记
  };
};
