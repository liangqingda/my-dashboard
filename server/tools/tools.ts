/**
 * 工具页路由：命令清单、触发一条命令、按运行 id 查进度、按命令 id 读最近一次记录。
 *
 * 与构建端点同口径：只校验同源，不走 agent 令牌；同一时刻只跑一条命令——
 * 真机安装共用 Xcode 构建产物，两条并发会互相覆盖。命令与路径来自注册表，
 * 请求体不带参数。
 *
 * 触发只负责起进程并回 202：装真机要跑几分钟，页面关掉弹窗后还得继续跑，
 * 进度走 `GET /api/tools/runs/:runId` 轮询，不把这个请求挂到进程结束。
 */

import type { ServerResponse } from 'node:http';
import { Router } from 'express';

import { isSameOrigin } from '../shared/middleware-host.ts';
import { readToolIcon, sendToolIcon } from './icon.ts';
import { findToolCommand, listToolEntries } from './registry.ts';
import { findLastRun, findToolRun, hasRunningTool, startToolRun } from './runs.ts';

/** 统一的 JSON 回包：与其它中间件一样只回 `{ message }` 形状的错误 */
const sendJson = (res: ServerResponse, status: number, body: unknown): void => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
};

/**
 * 挂工具命令端点。
 *
 * @param _root 仓库根（命令路径在注册表里写死，暂不依赖根目录；预留后续按根解析）
 */
export const tools = (_root: string): Router => {
  const router = Router();

  router.get('/api/tools', (_req, res) => {
    sendJson(res, 200, { tools: listToolEntries() });
  });

  /* 按运行 id 查进度：弹窗里按固定间隔轮询的就是它，跑完那一刻也仍能查到 */
  router.get('/api/tools/runs/:runId', (req, res) => {
    const run = findToolRun(req.params.runId ?? '');

    if (run === undefined) {
      sendJson(res, 404, { message: '没有这次运行的记录' });

      return;
    }

    sendJson(res, 200, run);
  });

  /* 最近一次记录：进页面读一次，卡片上的状态与「查看最近一次日志」都靠它 */
  router.get('/api/tools/:id/last-run', async (req, res) => {
    const tool = findToolCommand(req.params.id ?? '');

    if (!tool) {
      sendJson(res, 404, { message: '未找到这条工具命令' });

      return;
    }

    const run = await findLastRun(tool.id);

    if (run === undefined) {
      sendJson(res, 404, { message: '这条命令还没有运行记录' });

      return;
    }

    sendJson(res, 200, run);
  });

  /* 卡片上的 App 图标：注册表写死的 PNG，文件没改就只回 304 */
  router.get('/api/tools/:id/icon', async (req, res) => {
    const tool = findToolCommand(req.params.id ?? '');

    if (tool?.iconPath === undefined) {
      sendJson(res, 404, { message: '这条命令没有图标' });

      return;
    }

    const icon = await readToolIcon(tool.iconPath);

    if (icon === null) {
      sendJson(res, 404, { message: '图标文件不存在' });

      return;
    }

    sendToolIcon(req, res, icon);
  });

  router.post('/api/tools/:id/run', (req, res) => {
    const tool = findToolCommand(req.params.id ?? '');

    if (!tool) {
      sendJson(res, 404, { message: '未找到这条工具命令' });

      return;
    }

    if (!isSameOrigin(req)) {
      sendJson(res, 403, { message: '来源不可信' });

      return;
    }

    if (hasRunningTool()) {
      sendJson(res, 409, { message: '正在执行工具命令，请稍候' });

      return;
    }

    sendJson(res, 202, startToolRun(tool));
  });

  return router;
};
