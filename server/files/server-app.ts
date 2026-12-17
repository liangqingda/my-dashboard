/**
 * 运行本进程的「负责应用」：系统隐私（TCC）按它记权限，不是按 node 可执行文件。
 *
 * dev server 往往是某个图形应用拉起来的（豆包、终端、编辑器……），进程链顶端才是
 * 用户能在「完全磁盘访问权限」列表里勾选的那个应用。读图库被拦时，页面要能把
 * 这个名字直接说出来，而不是让用户猜「到底是给谁授权」。
 *
 * 判法（两条，先易后难）：
 * 1. 宿主应用给子进程注入的环境标识——后台起的 dev server 会被 reparent、进程链断掉，
 *    但环境变量还在；
 * 2. 沿 ppid 往上走，第一条落在 `X.app/Contents|Helpers|XPCServices` 里的命令行，取最外层 `X`。
 * 两条都认不出就给 null，调用方回落通用文案。
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** 往上追 pid 的上限：正常应用链路远小于这个数，防止异常父链成环 */
const MAX_ANCESTOR_STEPS = 20;

/** 从一行 `ps` 命令行里认出应用包名；不在 `.app` 里返回 null */
export const appNameFromCommand = (command: string): string | null => {
  const match = command.match(/([^/\s]+)\.app\/(?:Contents|Helpers|XPCServices)\//);

  return match?.[1] ?? null;
};

/** 读一个进程的命令行；进程已退出或读不到回 null */
const commandOf = async (pid: number): Promise<string | null> => {
  try {
    const { stdout } = await execFileAsync('ps', ['-o', 'command=', '-p', String(pid)]);

    return stdout.trim() || null;
  } catch {
    return null;
  }
};

/** 读一个进程的父进程；pid 是 1 或读不到回 null */
const parentOf = async (pid: number): Promise<number | null> => {
  try {
    const { stdout } = await execFileAsync('ps', ['-o', 'ppid=', '-p', String(pid)]);
    const parent = Number.parseInt(stdout.trim(), 10);

    return Number.isFinite(parent) && parent > 0 && parent !== pid ? parent : null;
  } catch {
    return null;
  }
};

/** 宿主应用注入的环境标识 → 应用名。按顺序匹配，命中即返回 */
const ENV_APP_HINTS: readonly {
  /** 判定环境变量，返回应用名或 null */
  read: (env: NodeJS.ProcessEnv) => string | null;
}[] = [
  {
    // 宿主应用给子进程注入自家前缀的变量
    read: (env) =>
      Object.keys(env).some((key) => key.startsWith('DOUBAO_')) ? 'Doubao' : null,
  },
  {
    // 终端 / 编辑器会在子进程里报自己是谁
    read: (env) => {
      const program = env.TERM_PROGRAM ?? '';

      if (program === 'Apple_Terminal') {
        return 'Terminal';
      }

      if (program === 'iTerm.app' || program === 'iTerm2') {
        return 'iTerm';
      }

      if (program === 'vscode') {
        return 'Visual Studio Code';
      }

      return null;
    },
  },
  {
    // Electron 应用普遍注入自己的 bundle id，认几个常见的
    read: (env) => {
      const bundleId = env.__CFBundleIdentifier ?? '';

      if (bundleId === 'com.apple.Terminal') {
        return 'Terminal';
      }

      if (bundleId === 'com.googlecode.iterm2') {
        return 'iTerm';
      }

      if (bundleId === 'com.microsoft.VSCode' || bundleId === 'com.microsoft.VSCodeInsiders') {
        return 'Visual Studio Code';
      }

      return null;
    },
  },
];

/** 从环境变量认出宿主应用（与进程链互补：后台进程会被 reparent，环境变量不会） */
export const appNameFromEnv = (env: NodeJS.ProcessEnv): string | null => {
  for (const hint of ENV_APP_HINTS) {
    const name = hint.read(env);

    if (name !== null) {
      return name;
    }
  }

  return null;
};

/** 一次进程链查询的结果缓存：同一个 dev server 生命周期内不会变 */
let cachedAppName: Promise<string | null> | null = null;

/** 认出拉起了本进程的应用包名（如「豆包」）；认不出回 null */
export const serverAppName = (): Promise<string | null> => {
  cachedAppName ??= (async () => {
    const fromEnv = appNameFromEnv(process.env);

    if (fromEnv !== null) {
      return fromEnv;
    }

    let pid: number | null = process.pid;

    for (let step = 0; step < MAX_ANCESTOR_STEPS && pid !== null; step += 1) {
      const command = await commandOf(pid);

      if (command === null) {
        return null;
      }

      const name = appNameFromCommand(command);

      if (name !== null) {
        return name;
      }

      pid = await parentOf(pid);
    }

    return null;
  })();

  return cachedAppName;
};
