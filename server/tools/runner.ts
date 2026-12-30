/**
 * 工具命令执行：起一次性子进程，边跑边把输出流出去，进程收场时回一条结果。
 *
 * 与常驻服务（agent/services）不同：这里的命令几十秒到几分钟跑完就结束。
 * 这里只管进程本身（起、流、超时收口）；「谁在跑、跑到哪、上一次是什么」归 `runs.ts`——
 * 页面要在过程中按运行 id 轮询进度，不能等请求回来才有第一条日志。
 * 口径参照 `server/build.ts`：当前 Node 已知、PATH 干净时按命令名找可执行文件。
 */

import { spawn } from 'node:child_process';

/** 命令上限：xcodebuild 冷启动 + 装真机给足余量，超时先 SIGTERM 再 SIGKILL */
const TOOL_TIMEOUT_MS = 300_000;

/** 进程收到终止信号后仍未退出时的强制终止等待时间 */
const TOOL_KILL_GRACE_MS = 5_000;

/** 挑失败原因时只留尾部：够定位就行，不把整段日志搬进内存 */
const OUTPUT_TAIL_CHARS = 4_000;

/** 失败原因只取一行，太长的行截断，避免提示被路径糊满 */
const FAILURE_MESSAGE_CHARS = 160;

/** 进程收场的结果：输出与耗时由运行记录自己攒，这里只说「成没成、为什么」 */
export type ToolRunSettle = {
  /** 是否成功退出（退出码 0） */
  ok: boolean;
  /** 退出码；没跑起来 / 被信号终止时为 null */
  exitCode: number | null;
  /** 失败原因一句话；成功时为空串 */
  message: string;
};

/** 起进程后的事件回调：输出按段流出去，收场只回调一次 */
export type ToolRunHandlers = {
  /** 每收到一段输出（stdout / stderr 合并，顺序即到达顺序）回调一次 */
  onOutput?: (chunk: string) => void;
  /** 进程收场回调一次：正常退出、起不来、超时都会走到 */
  onSettle: (settle: ToolRunSettle) => void;
};

/**
 * 从命令输出里挑一条给用户看的失败原因。
 *
 * 优先取带 `error` / `错误` 的那一行，都没有就取最后一行非空输出，再长也截到一行提示放得下。
 */
export const resolveToolFailure = (output: string): string => {
  const lines = output
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const picked = lines.find((line) => /error|错误/i.test(line)) ?? lines.at(-1) ?? '';

  return picked.length > FAILURE_MESSAGE_CHARS
    ? `${picked.slice(0, FAILURE_MESSAGE_CHARS)}…`
    : picked;
};

/**
 * 起一条工具命令，把输出与收场通过回调交出去（不返回 Promise：调用方拿不到「还在跑」的句柄，
 * 只能靠收场回调更新运行记录）。
 *
 * @param command 可执行文件（按 PATH 解析）
 * @param args 命令参数
 * @param cwd 子进程工作目录
 * @param handlers 输出与收场回调
 */
export const spawnTool = (
  command: string,
  args: readonly string[],
  cwd: string,
  handlers: ToolRunHandlers,
): void => {
  const child = spawn(command, [...args], {
    cwd,
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  /** 尾部输出：只用来挑失败原因，完整日志由运行记录自己攒 */
  let output = '';
  let settled = false;
  let timedOut = false;
  let killTimer: ReturnType<typeof setTimeout> | undefined;

  const collect = (chunk: Buffer) => {
    const text = chunk.toString();

    output = `${output}${text}`.slice(-OUTPUT_TAIL_CHARS);
    handlers.onOutput?.(text);
  };

  child.stdout?.on('data', collect);
  child.stderr?.on('data', collect);

  const timer = setTimeout(() => {
    timedOut = true;
    child.kill('SIGTERM');
    killTimer = setTimeout(() => child.kill('SIGKILL'), TOOL_KILL_GRACE_MS);
  }, TOOL_TIMEOUT_MS);

  /** 收场只走一次：`error` 之后 `close` 还可能再来一条 */
  const settle = (result: ToolRunSettle) => {
    if (settled) {
      return;
    }

    settled = true;
    clearTimeout(timer);

    if (killTimer !== undefined) {
      clearTimeout(killTimer);
    }

    handlers.onSettle(result);
  };

  child.once('error', (error) => {
    settle({ ok: false, exitCode: null, message: error.message });
  });

  child.once('close', (code) => {
    if (timedOut) {
      settle({ ok: false, exitCode: code, message: '命令超时，进程已终止' });

      return;
    }

    if (code === 0) {
      settle({ ok: true, exitCode: 0, message: '' });

      return;
    }

    settle({ ok: false, exitCode: code, message: resolveToolFailure(output) });
  });
};
