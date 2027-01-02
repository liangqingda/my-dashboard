/**
 * 工具命令的运行记录：谁在跑、跑到哪、上一次的完整日志。
 *
 * 为什么不在请求里等结果：装真机要跑几分钟，页面既要在过程中看进度，又允许关掉弹窗、
 * 关掉之后还得接着跑，所以「触发」只负责起进程并立刻回一条运行记录，进度由前端按运行 id 轮询。
 *
 * 落盘只在仓库外（`~/.config/my-dashboard/tool-runs/<命令 id>.json`，目录 0700、文件 0600）：
 * 每条命令留最近一次，后端重启后点「查看最近一次日志」还能翻到上次的输出。
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

import type { ToolRun, ToolRunStatus } from '../../src/contracts/tools.ts';
import { isObject } from '../shared/is-object.ts';
import type { ToolCommand } from './registry.ts';
import { spawnTool } from './runner.ts';

/** 配置目录：运行记录与其它本机痕迹同一处，都不进仓库 */
const RUN_DIR = path.join(homedir(), '.config', 'my-dashboard', 'tool-runs');

/** 累积输出上限：装真机的日志几十 KB 够定位，再长只留尾部 */
const OUTPUT_MAX_CHARS = 64_000;

/** 按运行 id 留最近几条：弹窗还开着时按 id 还能查到刚跑完的那条，再老的丢掉 */
const RUN_KEEP = 20;

/** 正在跑的那条：全局单飞，同一时刻最多一条 */
let running: ToolRun | null = null;

/** 按运行 id 索引的记录：跑完的也留着，页面最后一刻的轮询要查得到 */
const runsById = new Map<string, ToolRun>();

/** 每条命令最近一次记录：内存优先，读不到再去落盘文件里捞 */
const lastRuns = new Map<string, ToolRun>();

/** 对外只给快照：`durationMs` 跑着时按查询这一刻现算，调用方拿到的是死数据 */
const snapshot = (run: ToolRun): ToolRun => ({
  ...run,
  durationMs: (run.endedAt ?? Date.now()) - run.startedAt,
});

const recordFile = (toolId: string): string => path.join(RUN_DIR, `${toolId}.json`);

/** 按 id 记账；超过上限按开始时间丢最老的一条 */
const remember = (run: ToolRun): void => {
  runsById.set(run.id, run);

  if (runsById.size <= RUN_KEEP) {
    return;
  }

  const oldest = [...runsById.values()].toSorted((a, b) => a.startedAt - b.startedAt)[0];

  if (oldest !== undefined) {
    runsById.delete(oldest.id);
  }
};

/** 跑完写一份到仓库外；写失败不影响命令结果，只在服务端留一行痕迹 */
const persist = async (run: ToolRun): Promise<void> => {
  try {
    await mkdir(RUN_DIR, { mode: 0o700, recursive: true });
    await writeFile(recordFile(run.toolId), JSON.stringify(snapshot(run)), {
      mode: 0o600,
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);

    process.stderr.write(`[tools] 运行记录落盘失败：${reason}\n`);
  }
};

const isRunStatus = (value: unknown): value is ToolRunStatus =>
  value === 'running' || value === 'success' || value === 'failed';

/**
 * 校验落盘记录：字段不齐或类型不对就当没有，不把坏数据往页面送。
 *
 * 与页面 `services/tools.ts` 的 `parseToolRun` 同一份形状判据，两边各自独立——
 * 服务端不引 `src` 的运行时（同 `server/shared/is-object.ts`），只共享契约里的类型。
 */
const parseStoredRun = (payload: unknown): ToolRun | null => {
  if (!isObject(payload)) {
    return null;
  }

  const { durationMs, endedAt, exitCode, id, message, output, startedAt, status, toolId } =
    payload;

  if (
    typeof id !== 'string' ||
    typeof toolId !== 'string' ||
    !isRunStatus(status) ||
    typeof startedAt !== 'number' ||
    typeof durationMs !== 'number' ||
    typeof output !== 'string' ||
    typeof message !== 'string' ||
    (endedAt !== null && typeof endedAt !== 'number') ||
    (exitCode !== null && typeof exitCode !== 'number')
  ) {
    return null;
  }

  return { durationMs, endedAt, exitCode, id, message, output, startedAt, status, toolId };
};

/** 有没有命令在跑：全局单飞，触发第二条回 409 */
export const hasRunningTool = (): boolean => running !== null;

/**
 * 起一条命令并登记运行记录：立即返回这条记录，进程收场时把结果补进去。
 *
 * @param tool 注册表里的那条命令（可执行文件与工作目录来自它）
 * @param args 这次要跑的参数：有段的命令由注册表按选中的那段翻出来，没段就是注册表那份
 */
export const startToolRun = (tool: ToolCommand, args: readonly string[]): ToolRun => {
  const startedAt = Date.now();
  const run: ToolRun = {
    id: `${tool.id}-${startedAt.toString(36)}`,
    toolId: tool.id,
    status: 'running',
    startedAt,
    endedAt: null,
    durationMs: 0,
    exitCode: null,
    output: '',
    message: '',
  };

  running = run;
  lastRuns.set(tool.id, run);
  remember(run);

  spawnTool(tool.command, args, tool.cwd, {
    onOutput: (chunk) => {
      run.output = `${run.output}${chunk}`.slice(-OUTPUT_MAX_CHARS);
    },
    onSettle: (settle) => {
      run.status = settle.ok ? 'success' : 'failed';
      run.exitCode = settle.exitCode;
      run.message = settle.message;
      run.endedAt = Date.now();
      running = null;
      void persist(run);
    },
  });

  return snapshot(run);
};

/** 按运行 id 查一条记录；不在手上的（太久以前）返回 `undefined` */
export const findToolRun = (runId: string): ToolRun | undefined => {
  const run = runsById.get(runId);

  return run === undefined ? undefined : snapshot(run);
};

/** 读一条命令最近一次记录：内存没有再读落盘文件，都没有返回 `undefined` */
export const findLastRun = async (toolId: string): Promise<ToolRun | undefined> => {
  const cached = lastRuns.get(toolId);

  if (cached !== undefined) {
    return snapshot(cached);
  }

  try {
    const parsed = parseStoredRun(
      JSON.parse(await readFile(recordFile(toolId), 'utf8')) as unknown,
    );

    if (parsed === null) {
      return undefined;
    }

    lastRuns.set(toolId, parsed);

    return parsed;
  } catch {
    /* 没跑过、或文件读不出来：都按「没有记录」处理，页面显示空态 */
    return undefined;
  }
};
