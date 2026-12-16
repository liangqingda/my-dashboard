import { readFile } from 'node:fs/promises';
import path from 'node:path';

import type { Plugin } from 'vite';

import { isObject } from '../shared/is-object.ts';
import { bothServers } from '../shared/middleware-host.ts';
import { readJsonBody } from '../shared/read-json-body.ts';

import { setTechRecordMastery } from './tech-notes-mastery.ts';

/** 构建产物里的索引文件名，与 learn-tech 的 export_index.py 输出同名 */
const INDEX_FILE = 'tech-notes.index.json';

/** 构建产物里每篇正文的目录：一篇一个静态文件，打开时按名取 */
const BODY_DIR = 'tech-notes';

/** 记录 id 的形状（与 learn-tech `note.py` 的 `ID_RE` 一致）：`分类:短横线小写` */
const RECORD_ID_RE = /^[a-z][a-z0-9-]*:[a-z0-9][a-z0-9-]*$/;

/** learn-tech 的索引形状：只声明这里真的会读的字段 */
type TechIndex = {
  generatedAt?: string;
  count?: number;
  categories?: unknown[];
  records?: Array<{ note?: string }>;
};

/**
 * 技术笔记插件：把 learn-tech 仓库（同级目录，可用 `TECH_REPO_DIR` 指定）暴露给前端。
 *
 * 数据口径由记录仓库自己负责：索引来自它的 `dist/tech-notes.index.json`
 * （`python3 scripts/export_index.py` 生成），正文按 `records[].note` 的相对路径读取。
 * 本项目不解析 `records/tech.json`——字段怎么变、怎么校验都归记录仓库的 skill，
 * 这里只做「有就取、没有就说清」。
 *
 * - 开发 / preview：`GET /api/tech/notes` 回索引；`GET /api/tech/notes?name=notes/…md` 回单篇正文；
 *   `PATCH /api/tech/notes` 归档 / 取消归档一条记录（只改记录标记、重建索引，必要时提交记录仓库）。
 * - 构建：索引与正文各落成静态文件，供纯静态托管回退。
 */
export const techNotes = (root: string): Plugin => {
  const repoDir =
    process.env.TECH_REPO_DIR ?? path.resolve(root, '..', 'learn-tech');

  const indexPath = path.join(repoDir, 'dist', INDEX_FILE);

  const readIndex = async (): Promise<TechIndex> =>
    JSON.parse(await readFile(indexPath, 'utf-8')) as TechIndex;

  /** 只放行 notes/ 下的 .md，挡掉 `..` 与绝对路径 */
  const isNotePath = (value: string): boolean =>
    value.startsWith('notes/') &&
    value.endsWith('.md') &&
    !value.includes('..');

  let isBuild = false;

  return {
    name: 'tech-notes',
    configResolved(config) {
      isBuild = config.command === 'build';
    },
    async buildStart() {
      if (!isBuild) {
        return;
      }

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
    ...bothServers(async (server) => {
      // 读入口：索引 + 单篇正文
      server.middlewares.use('/api/tech/notes', async (req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');

        const url = new URL(req.url ?? '/', 'http://localhost');

        // 归档 / 取消归档：改记录里的标记，再让记录仓库自己重建索引
        if (req.method === 'PATCH') {
          try {
            const payload = await readJsonBody(req);

            if (!isObject(payload)) {
              throw new Error('请求体格式不正确');
            }

            const id = payload.id;
            const mastered = payload.mastered;

            if (typeof id !== 'string' || !RECORD_ID_RE.test(id)) {
              throw new Error('缺少记录 id');
            }

            // 两个方向都要显式声明：缺省就猜方向，等于替用户改状态
            if (typeof mastered !== 'boolean') {
              throw new Error('缺少归档状态');
            }

            res.end(
              JSON.stringify(
                await setTechRecordMastery(repoDir, id, mastered),
              ),
            );
          } catch (error) {
            res.statusCode = 400;
            res.end(
              JSON.stringify({
                code: 'EINVAL',
                message:
                  error instanceof Error ? error.message : '归档这条记录失败',
              }),
            );
          }

          return;
        }

        const name = url.searchParams.get('name');

        try {
          if (name !== null) {
            if (!isNotePath(name)) {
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

          res.end(JSON.stringify(await readIndex()));
        } catch (error) {
          res.statusCode = 500;
          res.end(
            JSON.stringify({
              code: 'EIO',
              message: `读取 learn-tech 索引失败：${
                error instanceof Error ? error.message : '未知原因'
              }。请先在 learn-tech 仓库执行 python3 scripts/export_index.py`,
            }),
          );
        }
      });
    }),
  };
};