import path from 'node:path';

import { Router } from 'express';

import type { StudyDirectory } from '../../src/contracts/study.ts';
import { contractIssue, GRAMMAR_DIR, repoDirOf } from '../english/english-contract.ts';
import { buildStudyIndex, readStudyNote, STUDY_DIR } from './study-notes-index.ts';

export const studyRepoDir = (root: string, directory: StudyDirectory): string =>
  directory === STUDY_DIR
    ? process.env.TECH_REPO_DIR ?? path.resolve(root, '..', 'learn-tech')
    : repoDirOf(root);

/**
 * 每个接口固定一份仓库与根目录，查询参数只能选择该目录下的文章。
 * - 开发 / preview：`GET /api/tech/study` 回索引；`GET /api/tech/study?name=study/…md` 回单篇正文。
 * - 英语语法讲解同一口径，额外核对英语仓库契约。
 * - 构建：索引与每篇正文各落成静态文件，供纯静态托管回退（见 `scripts/vite/snapshots/study-notes-snapshot.ts`）。
 */
export const studyNotes = (root: string, directory: StudyDirectory): Router => {
  const grammar = directory === GRAMMAR_DIR;
  const repoDir = studyRepoDir(root, directory);
  const router = Router();

  router.get(grammar ? '/api/english/grammar' : '/api/tech/study', async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');

    const url = new URL(req.url ?? '/', 'http://localhost');
    const name = url.searchParams.get('name');

    try {
      if (grammar) {
        const issue = await contractIssue(repoDir);

        if (issue !== null) {
          res.status(500).json({ code: 'ECONTRACT', message: issue });

          return;
        }
      }

      if (name !== null) {
        const content = await readStudyNote(repoDir, directory, name);

        if (content === null) {
          res.statusCode = 400;
          res.end(
            JSON.stringify({ code: 'EINVAL', message: '不允许的文件名' }),
          );

          return;
        }

        res.end(JSON.stringify({ content, name }));

        return;
      }

      res.end(JSON.stringify(await buildStudyIndex(repoDir, directory)));
    } catch (error) {
      // 路径本身合法、文件不在了（刚被改名 / 删除）：404 比 500 更接近事实
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        res.statusCode = 404;
        res.end(
          JSON.stringify({ code: 'ENOENT', message: '没有这篇学习笔记' }),
        );

        return;
      }

      res.statusCode = 500;
      res.end(
        JSON.stringify({
          code: 'EIO',
          message: `读取 ${directory}/ 失败：${
            error instanceof Error ? error.message : '未知原因'
          }`,
        }),
      );
    }
  });

  return router;
};
