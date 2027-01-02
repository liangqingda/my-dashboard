/**
 * 工具页路由：命令清单、触发一条命令、按运行 id 查进度、按命令 id 读最近一次记录。
 *
 * 与构建端点同口径：只校验同源，不走 agent 令牌；同一时刻只跑一条命令——
 * 真机安装共用 Xcode 构建产物，两条并发会互相覆盖。命令与路径来自注册表，
 * 请求体只带两样可选的东西：签名类命令的登录钥匙串密码、带段的命令要装到哪一段。
 * 密码只在签名授权还没办好时才会带：办过一次就长期有效，清单里 `keychainReady` 就是这个状态。
 *
 * 触发只负责起进程并回 202：装真机要跑几分钟，页面关掉弹窗后还得继续跑，
 * 进度走 `GET /api/tools/runs/:runId` 轮询，不把这个请求挂到进程结束。
 */

import type { IncomingMessage, ServerResponse } from 'node:http';
import { Router } from 'express';

import { isObject } from '../shared/is-object.ts';
import { isSameOrigin } from '../shared/middleware-host.ts';
import { readJsonBody } from '../shared/read-json-body.ts';
import { readToolIcon, sendToolIcon } from './icon.ts';
import { findToolCommand, listToolEntries, resolveToolArgs } from './registry.ts';
import { findLastRun, findToolRun, hasRunningTool, startToolRun } from './runs.ts';
import { authorizeSigning, inspectSigning } from './signing.ts';

/**
 * 钥匙串密码不对 / 没给时的业务码：页面据此把原因留在授权窗里就地重输，
 * 而不是当成「安装没触发」弹走。与前端 `pages/Tools/constants.ts` 的同名常量是一对，改一边要一起改。
 */
const KEYCHAIN_PASSWORD_CODE = 'KEYCHAIN_PASSWORD';

/**
 * 「这次还要收一次密码」的两句话：钥匙串锁着、或这台机器还没为当前证书办过授权。
 * 授权办过一次就长期有效，所以这两条正常情况下只在第一次、换证书之后、或睡醒重锁时出现。
 */
const NEEDS_SIGNING_MESSAGES: Record<'locked' | 'unauthorized', string> = {
  locked: '登录钥匙串锁着，输一次登录密码就能接着装',
  unauthorized: '这台机器还没给签名授权，输一次登录密码就办好，之后不用再输',
};

/** 统一的 JSON 回包：与其它中间件一样只回 `{ message }` 形状的错误 */
const sendJson = (res: ServerResponse, status: number, body: unknown): void => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
};

/**
 * 触发请求里可选的那两样：签名类命令的登录密码、带段的命令要装到哪一段。
 *
 * 没有请求体、不是合法 JSON、字段不是字符串，都按「没给」处理——
 * 由路由层按各自的口径回 400 讲清要什么，而不是把解析错误当成密码错报出去。
 */
type RunRequestBody = {
  /** 登录钥匙串密码；空串表示没给 */
  keychainPassword: string;
  /** 装到哪一段（`targets` 里的 id）；`undefined` 表示按注册表第一段跑 */
  target: string | undefined;
};

const readRunRequest = async (req: IncomingMessage): Promise<RunRequestBody> => {
  let payload: unknown;

  try {
    payload = await readJsonBody(req);
  } catch {
    return { keychainPassword: '', target: undefined };
  }

  if (!isObject(payload)) {
    return { keychainPassword: '', target: undefined };
  }

  const { keychainPassword, target } = payload;

  return {
    keychainPassword: typeof keychainPassword === 'string' ? keychainPassword : '',
    target: typeof target === 'string' ? target : undefined,
  };
};

/**
 * 挂工具命令端点。
 *
 * @param _root 仓库根（命令路径在注册表里写死，暂不依赖根目录；预留后续按根解析）
 */
export const tools = (_root: string): Router => {
  const router = Router();

  /* 清单里带一句「签名授权在不在」：页面靠它决定点安装是直接装还是先开授权窗 */
  router.get('/api/tools', async (_req, res) => {
    const signing = await inspectSigning();

    sendJson(res, 200, { tools: await listToolEntries(signing.ready) });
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

  router.post('/api/tools/:id/run', async (req, res) => {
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

    const { keychainPassword, target } = await readRunRequest(req);

    /* 段只能从注册表这几档里点一个：认不出就是页面与后端对不上，别拿默认那份糊过去 */
    const args = resolveToolArgs(tool, target);

    if (args === null) {
      sendJson(res, 400, { message: '没有这一种安装段，刷新页面再试' });

      return;
    }

    /*
     * 签名类命令：授权办过就直接起进程；没办过（或钥匙串锁着）才要密码。
     * 不先办好，codesign 会停下来弹 macOS 系统窗等人，安装就卡在那儿了。
     */
    if (tool.needsKeychain) {
      if (keychainPassword === '') {
        const signing = await inspectSigning();

        if (!signing.ready) {
          sendJson(res, 400, {
            code: KEYCHAIN_PASSWORD_CODE,
            message: NEEDS_SIGNING_MESSAGES[signing.reason],
          });

          return;
        }
      } else {
        const auth = await authorizeSigning(keychainPassword);

        if (!auth.ok) {
          sendJson(res, 401, { code: KEYCHAIN_PASSWORD_CODE, message: auth.message });

          return;
        }

        /* 授权这一两秒里可能有人又点了一次：起进程前再确认一次单飞 */
        if (hasRunningTool()) {
          sendJson(res, 409, { message: '正在执行工具命令，请稍候' });

          return;
        }
      }
    }

    sendJson(res, 202, startToolRun(tool, args));
  });

  return router;
};
