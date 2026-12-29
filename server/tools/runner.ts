/**
 * 工具命令执行：起一次性子进程，跑完即退出，回传成功与否、耗时、退出码与尾部输出。
 *
 * 与常驻服务（agent/services）不同：这里的命令几十秒到几分钟跑完就结束，不做长连接跟踪。
 * 口径参照 `server/build.ts`：当前 Node 已知、PATH 干净时按命令名找可执行文件；
 * 输出只留尾部，失败时挑一条可读原因。
 */

import { spawn } from 'node:child_process';

import type { ToolRunOutcome } from '../../src/contracts/tools.ts';

/** 命令上限：xcodebuild 冷启动 + 装真机给足余量，超时先 SIGTERM 再 SIGKILL */
const TOOL_TIMEOUT_MS = 300_000;

/** 进程收到终止信号后仍未退出时的强制终止等待时间 */
const TOOL_KILL_GRACE_MS = 5_000;

/** 输出只留尾部：失败时够定位就行，不把整段日志搬进内存 */
const OUTPUT_TAIL_CHARS = 4_000;

/** 失败原因只取一行，太长的行截断，避免提示被路径糊满 */
const FAILURE_MESSAGE_CHARS = 160;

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
 * 跑一条工具命令，收成执行结果。
 *
 * @param command 可执行文件（按 PATH 解析）
 * @param args 命令参数
 * @param cwd 子进程工作目录
 */
export const runTool = (
  command: string,
  args: readonly string[],
  cwd: string,
): Promise<ToolRunOutcome> =>
  new Promise((resolve) => {
    const startedAt = Date.now();
    const child = spawn(command, [...args], {
      cwd,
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
      killTimer = setTimeout(() => child.kill('SIGKILL'), TOOL_KILL_GRACE_MS);
    }, TOOL_TIMEOUT_MS);

    const finish = (partial: Omit<ToolRunOutcome, 'durationMs'>) => {
      clearTimeout(timer);
      if (killTimer !== undefined) clearTimeout(killTimer);
      resolve({ ...partial, durationMs: Date.now() - startedAt });
    };

    child.once('error', (error) => {
      finish({
        ok: false,
        exitCode: null,
        output: '',
        message: error.message,
      });
    });

    child.once('close', (code) => {
      if (timedOut) {
        finish({
          ok: false,
          exitCode: code,
          output,
          message: '命令超时，进程已终止',
        });

        return;
      }

      if (code === 0) {
        finish({ ok: true, exitCode: 0, output, message: '' });

        return;
      }

      finish({
        ok: false,
        exitCode: code,
        output,
        message: resolveToolFailure(output),
      });
    });
  });
