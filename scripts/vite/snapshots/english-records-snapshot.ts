import type { Plugin } from 'vite';

import { contractIssue, repoDirOf } from '../../../server/english/english-contract.ts';
import { readCategoryConfig } from '../../../server/english/english-notes-store.ts';
import { RECORDS_DETAIL_DIR, RECORDS_INDEX_FILE } from '../../../server/english/english-records.ts';
import {
  collectRecordDetails,
  recordDetailPath,
  toRecordSummary,
} from '../../../server/english/english-records-store.ts';

export const englishRecordsSnapshot = (root: string): Plugin => {
  const repoDir = repoDirOf(root);

  return {
    name: 'englishRecords-snapshot',
    apply: 'build',
    async buildStart() {
      // 契约对不上就停下构建：别把「读空了 / 读歪了」的知识库快照发布出去
      const issue = await contractIssue(repoDir);

      if (issue !== null) {
        throw new Error(issue);
      }

      const details = await collectRecordDetails(repoDir);

      this.emitFile({
        fileName: RECORDS_INDEX_FILE,
        source: JSON.stringify({
          categories: await readCategoryConfig(repoDir),
          records: details.map(toRecordSummary),
        }),
        type: 'asset',
      });

      for (const detail of details) {
        this.emitFile({
          fileName: `${RECORDS_DETAIL_DIR}/${recordDetailPath(detail.id)}`,
          source: JSON.stringify(detail),
          type: 'asset',
        });
      }
    },
    // dev 与 preview 共用同一段挂载：构建产物同样要能读记录、删记录
  };
};
