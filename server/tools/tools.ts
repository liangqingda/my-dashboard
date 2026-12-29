/**
 * 工具页路由：返回命令清单，以及按 id 触发一条一次性命令。
 *
 * 与构建端点同口径：只校验同源，不走 agent 令牌；同一时刻只跑一条命令——
 * 真机安装共用 Xcode 构建产物，两条并发会互相覆盖。命令与路径来自注册表，
 * 请求体不带参数。
 */

import type { ServerResponse } from 'node:http';
import { Router } from 'express';

import { isSameOrigin } from '../shared/middleware-host.ts';
import { findToolCommand, listToolEntries } from './registry.ts';
import { runTool } from './runner.ts';

/** 全局单飞：同一时刻只允许一条工具命令在跑，重复触发回 409 */
let busy = false;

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

    if (busy) {
      sendJson(res, 409, { message: '正在执行工具命令，请稍候' });

      return;
    }

    busy = true;
    void runTool(tool.command, tool.args, tool.cwd)
      .then((outcome) => {
        sendJson(res, outcome.ok ? 200 : 500, outcome);
      })
      .finally(() => {
        busy = false;
      });
  });

  return router;
};
