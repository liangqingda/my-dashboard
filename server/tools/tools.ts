/**
 * 工具页路由：命令清单、触发一条命令、按运行 id 查进度、按命令 id 读最近一次记录。
 *
 * 与构建端点同口径：只校验同源，不走 agent 令牌；同一时刻只跑一条命令——
 * 真机安装共用 Xcode 构建产物，两条并发会互相覆盖。命令与路径来自注册表，
 * 请求体只带一样东西：签名类命令的登录钥匙串密码（其余命令不吃请求体）。
 *
 * 密码只在授权那一步要：授权成功会在仓库外记一笔标记，之后点安装不再问密码；
 * 标记丢了或系统窗又冒出来，走 `POST /api/tools/:id/keychain` 单独重授权一次。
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
import { findToolCommand, listToolEntries } from './registry.ts';
import { findLastRun, findToolRun, hasRunningTool, startToolRun } from './runs.ts';
import { authorizeSigning, hasSigningAuth, rememberSigningAuth } from './signing.ts';

/**
 * 钥匙串密码不对 / 没给时的业务码：页面据此把原因留在授权窗里就地重输，
 * 而不是当成「安装没触发」弹走。与前端 `pages/Tools/constants.ts` 的同名常量是一对，改一边要一起改。
 */
const KEYCHAIN_PASSWORD_CODE = 'KEYCHAIN_PASSWORD';

/** 统一的 JSON 回包：与其它中间件一样只回 `{ message }` 形状的错误 */
const sendJson = (res: ServerResponse, status: number, body: unknown): void => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
};

/**
 * 读触发请求里的钥匙串密码：只有签名类命令会带。
 *
 * 没有请求体、不是合法 JSON、字段不是字符串，都按「没给密码」处理——
 * 由路由层回 400 讲清要什么，而不是把解析错误当成密码错报出去。
 */
const readKeychainPassword = async (req: IncomingMessage): Promise<string> => {
  let payload: unknown;

  try {
    payload = await readJsonBody(req);
  } catch {
    return '';
  }

  if (!isObject(payload)) {
    return '';
  }

  const { keychainPassword } = payload;

  return typeof keychainPassword === 'string' ? keychainPassword : '';
};

/**
 * 挂工具命令端点。
 *
 * @param _root 仓库根（命令路径在注册表里写死，暂不依赖根目录；预留后续按根解析）
 */
export const tools = (_root: string): Router => {
  const router = Router();

  router.get('/api/tools', async (_req, res) => {
    sendJson(res, 200, { tools: await listToolEntries() });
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

    /* 签名类命令先拿密码把授权办好再起进程：不先办好，codesign 会停下来弹 macOS 系统窗等人 */
    if (tool.needsKeychain) {
      const keychainPassword = await readKeychainPassword(req);

      if (keychainPassword === '') {
        /* 授权过一次就不再问密码：标记在就照常起进程，省掉每次输密码那一步 */
        if (!(await hasSigningAuth())) {
          sendJson(res, 400, {
            code: KEYCHAIN_PASSWORD_CODE,
            message: '签名安装要先给登录钥匙串密码',
          });

          return;
        }
      } else {
        const auth = await authorizeSigning(keychainPassword);

        if (!auth.ok) {
          sendJson(res, 401, { code: KEYCHAIN_PASSWORD_CODE, message: auth.message });

          return;
        }

        await rememberSigningAuth();

        /* 授权这一两秒里可能有人又点了一次：起进程前再确认一次单飞 */
        if (hasRunningTool()) {
          sendJson(res, 409, { message: '正在执行工具命令，请稍候' });

          return;
        }
      }
    }

    sendJson(res, 202, startToolRun(tool));
  });

  /* 只补签名授权、不起进程：系统窗又冒出来时，卡片上的「重新授权签名」走这里 */
  router.post('/api/tools/:id/keychain', async (req, res) => {
    const tool = findToolCommand(req.params.id ?? '');

    if (!tool) {
      sendJson(res, 404, { message: '未找到这条工具命令' });

      return;
    }

    if (!isSameOrigin(req)) {
      sendJson(res, 403, { message: '来源不可信' });

      return;
    }

    if (!tool.needsKeychain) {
      sendJson(res, 400, { message: '这条命令不用签名授权' });

      return;
    }

    const keychainPassword = await readKeychainPassword(req);

    if (keychainPassword === '') {
      sendJson(res, 400, {
        code: KEYCHAIN_PASSWORD_CODE,
        message: '签名授权要先给登录钥匙串密码',
      });

      return;
    }

    const auth = await authorizeSigning(keychainPassword);

    if (!auth.ok) {
      sendJson(res, 401, { code: KEYCHAIN_PASSWORD_CODE, message: auth.message });

      return;
    }

    await rememberSigningAuth();
    sendJson(res, 200, { keychainAuthorized: true });
  });

  return router;
};
