/**
 * 工具页接口访问层：读取命令清单，按 id 触发一次性命令。
 *
 * 与构建端点同链路：走 Express 中间件应答，不经过 agent，不带会话令牌；
 * 只要求同源。命令与路径来自后端注册表，这里不传参数。
 */

import type { ToolEntry, ToolRunOutcome } from '@/contracts/tools';
import { isObject } from '@/utils/is-object';
import { isLocalCapable } from '@/utils/app-mode';
import { fetchResponse } from '@/utils/http';

/** 命令执行上限：略大于后端 300 秒收口，给回包留一点余量 */
const RUN_TIMEOUT_MS = 320_000;

/** 解析清单回包：认 `{ tools: [...] }`，条目字段齐全才收下 */
const parseToolEntries = (payload: unknown): ToolEntry[] => {
  if (!isObject(payload) || !Array.isArray(payload.tools)) {
    return [];
  }

  return payload.tools.flatMap((item): ToolEntry[] => {
    if (!isObject(item)) {
      return [];
    }

    const { id, group, title, description, platform } = item;

    if (
      typeof id !== 'string' ||
      typeof group !== 'string' ||
      typeof title !== 'string' ||
      typeof description !== 'string' ||
      typeof platform !== 'string'
    ) {
      return [];
    }

    return [
      {
        id,
        group: group as ToolEntry['group'],
        title,
        description,
        platform: platform as ToolEntry['platform'],
      },
    ];
  });
};

/** 读取工具命令清单 */
export const fetchTools = async (): Promise<ToolEntry[]> => {
  if (!isLocalCapable()) {
    throw new Error('当前宿主没有本机接口，无法读取工具命令');
  }

  const response = await fetchResponse('/api/tools', {
    failureMessage: '读取工具命令失败',
    method: 'GET',
  });

  return parseToolEntries(await response.json());
};

/** 触发一条工具命令：跑完即退出，回包带成功与否、退出码与尾部输出 */
export const runToolCommand = async (id: string): Promise<ToolRunOutcome> => {
  if (!isLocalCapable()) {
    throw new Error('当前宿主没有本机接口，无法执行命令');
  }

  const response = await fetchResponse(`/api/tools/${encodeURIComponent(id)}/run`, {
    failureMessage: '执行工具命令失败',
    headers: { 'X-Dashboard-Request': '1' },
    method: 'POST',
    signal: AbortSignal.timeout(RUN_TIMEOUT_MS),
  });

  return (await response.json()) as ToolRunOutcome;
};
