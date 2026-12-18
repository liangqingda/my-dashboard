import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { Router } from 'express';

import { buildStudyIndex, isStudyPath } from './study-notes-index.ts';

/**
 * 技术笔记页的「笔记」一栏：把 learn-tech 的 `study/` 目录暴露给前端。
 *
 * 与 `tech-notes.ts` 的区别只在数据口径：那里读记录仓库导出的索引（方案库有 `records/` 与
 * `note.py check` 管着），这里按目录现扫——学习笔记没有记录、没有索引文件，目录就是清单。
 *
 * - 开发 / preview：`GET /api/tech/study` 回索引；`GET /api/tech/study?name=study/…md` 回单篇正文。
 * - 构建：索引与每篇正文各落成静态文件，供纯静态托管回退（见 `scripts/vite/snapshots/study-notes-snapshot.ts`）。
 * - 只读：学习笔记的写入归 learn-tech 的 `study-notes` skill，本项目不提供删除 / 编辑接口。
 */
export const studyNotes = (root: string): Router => {
  const repoDir =
    process.env.TECH_REPO_DIR ?? path.resolve(root, '..', 'learn-tech');

  const router = Router();

  router.use('/api/tech/study', async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');

    const url = new URL(req.url ?? '/', 'http://localhost');
    const name = url.searchParams.get('name');

    try {
      if (name !== null) {
        if (!isStudyPath(name)) {
          res.statusCode = 400;
          res.end(
            JSON.stringify({ code: 'EINVAL', message: '不允许的文件名' }),
          );

          return;
        }

        const content = await readFile(path.join(repoDir, name), 'utf-8');

        res.end(JSON.stringify({ content, name }));

        return;
      }

      res.end(JSON.stringify(await buildStudyIndex(repoDir)));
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
          message: `读取 learn-tech 的 study/ 失败：${
            error instanceof Error ? error.message : '未知原因'
          }`,
        }),
      );
    }
  });

  return router;
};
