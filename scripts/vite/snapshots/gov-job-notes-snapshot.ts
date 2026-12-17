import type { Plugin } from 'vite';

import { readFile } from 'node:fs/promises';
import path from 'node:path';

import {
  contractIssue,
  govJobRepoDir,
  readGovJobContract,
} from '../../../server/gov-job/gov-job-contract.ts';
import { GOV_JOB_BODY_DIR, GOV_JOB_INDEX_FILE } from '../../../server/gov-job/gov-job-notes.ts';
import { collectSnapshot } from '../../../server/gov-job/gov-job-notes-store.ts';

export const govJobNotesSnapshot = (root: string): Plugin => {
  const repoDir = govJobRepoDir(root);

  const snapshot = async () => {
    const issue = contractIssue(await readGovJobContract(repoDir));

    if (issue !== null) throw new Error(issue);

    return collectSnapshot(repoDir);
  };

  return {
    name: 'govJobNotes-snapshot',
    apply: 'build',
    async buildStart() {
      const data = await snapshot();

      this.emitFile({
        type: 'asset',
        fileName: GOV_JOB_INDEX_FILE,
        source: JSON.stringify({
          generatedAt: new Date().toISOString(),
          ...data,
        }),
      });

      for (const item of data.items) {
        this.emitFile({
          type: 'asset',
          fileName: `${GOV_JOB_BODY_DIR}/${item.name}`,
          source: await readFile(path.join(repoDir, item.name), 'utf-8'),
        });
      }
    },
  };
};
