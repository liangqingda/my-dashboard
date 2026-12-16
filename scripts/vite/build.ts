/**
 * 构建端点：服务页「页面宿主」行的「构建」按钮调它。
 *
 * 跑的是 `package.json` 的 build（`vite build`），但直接用当前 Node 执行 vite 的
 * bin，而不是 spawn `pnpm`：launchd 起的 preview 进程 PATH 很干净，按命令名找
 * pnpm 不一定找得到，当前进程的 node 却是已知的。
 *
 * 构建产物落回 `dist/`，刷新页面即可用上；宿主中间件本身没变，不需要重启 preview。
 */

import { spawn } from 'node:child_process';
import type { ServerResponse } from 'node:http';
import path from 'node:path';

import type { Plugin } from 'vite';

import type { BuildOutcome } from '../../src/contracts/services.ts';

import { bothServers, isSameOrigin } from '../server/shared/middleware-host.ts';
import type { MiddlewareHost } from '../server/shared/middleware-host.ts';

/** 构建端点：服务页触发一次生产构建 */
const BUILD_ROUTE = '/api/build';

/** 构建上限：正常一次 3 秒上下，给足冷启动与依赖预打包的余量 */
const BUILD_TIMEOUT_MS = 180_000;

/** 进程收到终止信号后仍未退出时的强制终止等待时间。 */
const BUILD_KILL_GRACE_MS = 5_000;

/** 输出只留尾部：失败时够定位就行，不把整段日志搬进内存 */
const OUTPUT_TAIL_CHARS = 4000;

/** 失败原因只取一行，太长的行截断，避免提示框被路径糊满 */
const FAILURE_MESSAGE_CHARS = 160;

/** 同一时刻只允许一个构建：两个构建同时写 `dist/` 会互相覆盖成一个坏产物 */
let building = false;

/**
 * 从构建输出里挑一条给用户看的失败原因。
 *
 * 优先取带 `error` / `错误` 的那一行（rollup 与 tsc 的失败行都带这个），
 * 都没有就取最后一行非空输出，再长也截到一行提示放得下。
 *
 * @param output 构建输出的尾部
 */
export const resolveBuildFailure = (output: string): string => {
  const lines = output
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const picked =
    lines.find((line) => /error|错误/i.test(line)) ?? lines.at(-1) ?? '';

  return picked.length > FAILURE_MESSAGE_CHARS
    ? `${picked.slice(0, FAILURE_MESSAGE_CHARS)}…`
    : picked;
};

/** 跑一次 `vite build`，把成功与否、耗时与输出尾部收成一个结果 */
const runBuild = (root: string): Promise<BuildOutcome> =>
  new Promise((resolve) => {
    const startedAt = Date.now();
    const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
    const child = spawn(process.execPath, [viteBin, 'build'], {
      cwd: root,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let output = '';
    const collect = (chunk: Buffer) => {
      output = `${output}${chunk.toString()}`.slice(-OUTPUT_TAIL_CHARS);
    };

    child.stdout?.on('data', collect);
    child.stderr?.on('data', collect);

    let timedOut = false;
    let killTimer: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
      killTimer = setTimeout(() => child.kill('SIGKILL'), BUILD_KILL_GRACE_MS);
    }, BUILD_TIMEOUT_MS);

    const finish = (ok: boolean, message = '') => {
      clearTimeout(timer);
      if (killTimer !== undefined) clearTimeout(killTimer);
      resolve({ ok, durationMs: Date.now() - startedAt, message });
    };

    child.once('error', (error) => finish(false, error.message));
    child.once('close', (code) => {
      if (timedOut) {
        finish(false, '构建超时，进程已终止');

        return;
      }

      if (code === 0) {
        finish(true);

        return;
      }

      finish(false, resolveBuildFailure(output));
    });
  });

/** 统一的 JSON 回包：与其它中间件一样只回 `{ message }` 形状的错误 */
const sendJson = (res: ServerResponse, status: number, body: unknown): void => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
};

/**
 * 挂构建端点。
 *
 * 写接口同样只校验来源：构建不改任何源文件，产出的 `dist/` 本来就是可重新生成的。
 */
const attachBuild =
  (root: string) =>
  (server: MiddlewareHost): void => {
    server.middlewares.use(BUILD_ROUTE, (req, res) => {
      if (req.method !== 'POST') {
        sendJson(res, 405, { message: '不支持的请求方法' });

        return;
      }

      if (!isSameOrigin(req)) {
        sendJson(res, 403, { message: '来源不可信' });

        return;
      }

      if (building) {
        sendJson(res, 409, { message: '正在构建，请稍候' });

        return;
      }

      building = true;
      void runBuild(root)
        .then((result) => {
          sendJson(res, result.ok ? 200 : 500, result);
        })
        .finally(() => {
          building = false;
        });
    });
  };

/**
 * 构建插件：dev 与 preview 都挂，谁在跑就由谁构建（避免打开两个页面各建一次）。
 *
 * @param root 仓库根目录，构建命令在这里执行
 */
export const build = (root: string): Plugin => ({
  name: 'app-build',
  ...bothServers(attachBuild(root)),
});
