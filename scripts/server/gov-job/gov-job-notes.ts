/**
 * 公考插件：把 `../learn-gov-job` 的笔记、错题与练习记录暴露给「公考」页。
 *
 * 页面只读：列表读摘要，正文按名单独取；不在本项目里改数据仓库的任何文件。
 *
 * - 开发 / preview：`GET /api/gov-job/notes` 回分类清单 + 摘要；
 *   `GET /api/gov-job/notes?name=notes/…md` 回单篇正文。
 * - 构建：索引落成 `gov-job-notes.index.json`，每篇正文单独落成
 *   `gov-job-notes/<相对路径>`，供纯静态托管按需取。
 *
 * 每次请求先核对数据仓库的 `contract.json`：目录 / 文件位置对不上就回 500 + 原因，
 * 不让页面「正常但为空」；构建期对不上直接失败，别把空快照发出去。
 */

import { readFile } from 'node:fs/promises';
import path from 'node:path';

import type { Plugin } from 'vite';

import { bothServers } from '../shared/middleware-host.ts';

import { contractIssue, govJobRepoDir, readGovJobContract } from './gov-job-contract.ts';
import {
  collectSnapshot,
  isItemPath,
  readItemBody,
} from './gov-job-notes-store.ts';

/** 构建产物里的列表索引 */
export const GOV_JOB_INDEX_FILE = 'gov-job-notes.index.json';

/** 构建产物里每篇正文的目录，前端 `BODY_DIR` 与它一致 */
export const GOV_JOB_BODY_DIR = 'gov-job-notes';

/** 统一的 JSON 响应头 */
const sendJson = (
  res: { setHeader: (name: string, value: string) => void },
): void => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
};

/**
 * 公考插件：`root` 是项目根目录，数据仓库默认取同级 `../learn-gov-job`，
 * 可用环境变量 `GOV_JOB_REPO_DIR` 指定其它路径。
 */
export const govJobNotes = (root: string): Plugin => {
  const repoDir = govJobRepoDir(root);

  /** 是否处于构建：`emitFile` 只在构建期可用，开发期由中间件实时读盘 */
  let isBuild = false;

  /** 核对契约后读一次快照；任一环节失败都抛中文原因 */
  const snapshot = async () => {
    const issue = contractIssue(await readGovJobContract(repoDir));

    if (issue !== null) {
      throw new Error(issue);
    }

    return collectSnapshot(repoDir);
  };

  return {
    name: 'gov-job-notes',
    configResolved(config) {
      isBuild = config.command === 'build';
    },
    async buildStart() {
      if (!isBuild) {
        return;
      }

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
    ...bothServers((server) => {
      server.middlewares.use('/api/gov-job/notes', async (req, res) => {
        sendJson(res);

        if (req.method !== 'GET') {
          res.statusCode = 405;
          res.end(JSON.stringify({ code: 'EMETHOD', message: '只支持读取' }));

          return;
        }

        const url = new URL(req.url ?? '/', 'http://localhost');
        const name = url.searchParams.get('name');

        try {
          if (name !== null) {
            if (!isItemPath(name)) {
              res.statusCode = 400;
              res.end(
                JSON.stringify({ code: 'EINVAL', message: '不允许的文件名' }),
              );

              return;
            }

            res.end(
              JSON.stringify({
                content: await readItemBody(repoDir, name),
                name,
              }),
            );

            return;
          }

          res.end(JSON.stringify(await snapshot()));
        } catch (error) {
          const message =
            error instanceof Error ? error.message : '读取公考笔记失败';
          const missing =
            typeof error === 'object' &&
            error !== null &&
            'code' in error &&
            error.code === 'ENOENT';

          res.statusCode = missing ? 404 : 500;
          res.end(
            JSON.stringify({
              code: missing ? 'ENOENT' : 'EIO',
              message: missing ? '这篇笔记已经不在了' : message,
            }),
          );
        }
      });
    }),
  };
};