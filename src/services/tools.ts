/**
 * 工具页接口访问层：读取命令清单、触发一条命令、按运行 id 轮询进度、读最近一次记录。
 *
 * 与构建端点同链路：走 Express 中间件应答，不经过 agent，不带会话令牌；
 * 只要求同源。命令与路径来自后端注册表，这里不传参数。
 */

import type {
  ToolEntry,
  ToolRun,
  ToolRunRequest,
  ToolRunStatus,
  ToolTarget,
} from '@/contracts/tools';
import { isObject } from '@/utils/is-object';
import { isLocalCapable } from '@/utils/app-mode';
import {
  fetchJson,
  fetchResponse,
  readJson,
  type RequestOptions,
} from '@/utils/http';

/**
 * 触发与轮询的超时：这些都是「立刻回一条记录」的短请求，命令本身跑多久由后端管；
 * 给 20 秒是给本机中间件冷启动留余量，超了按网络失败提示，不假装命令没跑。
 */
const RUN_REQUEST_TIMEOUT_MS = 20_000;

/** 触发请求要带的同源标记头（与写入类端点同一口径） */
const WRITE_HEADERS = { 'X-Dashboard-Request': '1' };

/** 后端只会给这三种阶段，认不出的当格式不对 */
const isRunStatus = (value: unknown): value is ToolRunStatus =>
  value === 'running' || value === 'success' || value === 'failed';

/** 解析运行记录：字段齐全才收下，缺一个就当格式不认识 */
const parseToolRun = (payload: unknown): ToolRun | null => {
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

/** 解析可选的安装段：缺字段、字段不对的条目直接丢掉，页面照空数组处理（不给选段） */
const parseTargets = (payload: unknown): ToolTarget[] => {
  if (!Array.isArray(payload)) {
    return [];
  }

  return payload.flatMap((item): ToolTarget[] => {
    if (!isObject(item) || typeof item.id !== 'string' || typeof item.label !== 'string') {
      return [];
    }

    return [{ id: item.id, label: item.label }];
  });
};

/** 解析清单回包：认 `{ tools: [...] }`，条目字段齐全才收下 */
const parseToolEntries = (payload: unknown): ToolEntry[] => {
  if (!isObject(payload) || !Array.isArray(payload.tools)) {
    return [];
  }

  return payload.tools.flatMap((item): ToolEntry[] => {
    if (!isObject(item)) {
      return [];
    }

    const {
      id,
      group,
      title,
      description,
      iconUrl,
      keychainReady,
      needsKeychain,
      platform,
      sizeBytes,
      targets,
    } = item;

    if (
      typeof id !== 'string' ||
      typeof group !== 'string' ||
      typeof title !== 'string' ||
      typeof description !== 'string' ||
      typeof platform !== 'string'
    ) {
      return [];
    }

    const signed = needsKeychain === true;

    return [
      {
        id,
        group: group as ToolEntry['group'],
        title,
        description,
        platform: platform as ToolEntry['platform'],
        /* 老后端不认这个字段时给 null，页面按「没有自己的图标」用分组图标兜底 */
        iconUrl: typeof iconUrl === 'string' ? iconUrl : null,
        /* 老后端不认这个字段时按「不需要密码」处理，点安装照常直达 */
        needsKeychain: signed,
        /*
         * 签名授权状态：老后端不认这个字段时按「还没办好」处理，点安装先开授权窗——
         * 多问一次密码不会出错，反过来（当成已办好）会让 codesign 停下来弹系统窗。
         */
        keychainReady: signed ? keychainReady === true : true,
        /* 老后端或包还没构建过时给 null，页面隐藏体积段 */
        sizeBytes: typeof sizeBytes === 'number' && Number.isFinite(sizeBytes) ? sizeBytes : null,
        /* 老后端不认这个字段时按「没有可选段」处理，点安装照注册表默认参数跑 */
        targets: parseTargets(targets),
      },
    ];
  });
};

/** 本机接口不可用时统一抛这一句：纯静态托管读不到也跑不了 */
const assertLocalCapable = (message: string): void => {
  if (!isLocalCapable()) {
    throw new Error(message);
  }
};

/** 轮询 / 触发这类短请求共用的选项 */
const runRequestOptions = (failureMessage: string): RequestOptions => ({
  failureMessage,
  signal: AbortSignal.timeout(RUN_REQUEST_TIMEOUT_MS),
});

/** 读取工具命令清单 */
export const fetchTools = async (): Promise<ToolEntry[]> => {
  assertLocalCapable('当前宿主没有本机接口，无法读取工具命令');

  const response = await fetchResponse(
    '/api/tools',
    runRequestOptions('读取工具命令失败'),
  );

  return parseToolEntries(await response.json());
};

/**
 * 触发一条命令：立刻回一条运行记录（状态为 `running`），进度随后轮询。
 *
 * 签名类命令要带上登录钥匙串密码：后端拿它解锁钥匙串、给 codesign 补上授权，
 * 后端的授权在起进程之前完成，所以密码不对时这里会抛 401，命令一步都没跑。
 *
 * @param id 命令 id（注册表里的那条）
 * @param keychainPassword 登录钥匙串密码；不给就不带这个字段（不需要签名的命令）
 * @param target 装到哪一段（`entry.targets` 里的 id）；不给就按后端第一段跑
 * @throws HTTP 401（密码不对）、400（段不认识）、409（另一条命令在跑）、网络失败与后端报错，文案可直接给用户看
 */
export const startToolRun = async (
  id: string,
  keychainPassword?: string,
  target?: string,
): Promise<ToolRun> => {
  assertLocalCapable('当前宿主没有本机接口，无法执行命令');

  /* 没给的一律不带这个字段：不需要签名的命令不必带空串、没选段的命令不必带空值 */
  const payload: ToolRunRequest = {
    ...(keychainPassword === undefined ? {} : { keychainPassword }),
    ...(target === undefined ? {} : { target }),
  };

  return fetchJson(`/api/tools/${encodeURIComponent(id)}/run`, {
    ...runRequestOptions('触发命令失败'),
    body: Object.keys(payload).length === 0 ? undefined : payload,
    headers: WRITE_HEADERS,
    method: 'POST',
    parse: parseToolRun,
    payloadLabel: '运行记录',
  });
};

/** 按运行 id 读一次进度 */
export const fetchToolRun = async (runId: string): Promise<ToolRun> =>
  fetchJson(`/api/tools/runs/${encodeURIComponent(runId)}`, {
    ...runRequestOptions('读取执行进度失败'),
    method: 'GET',
    parse: parseToolRun,
    payloadLabel: '运行记录',
  });

/**
 * 读一条命令最近一次记录；还没跑过返回 `null`（后端 404 属于正常分支）。
 */
export const fetchLastToolRun = async (id: string): Promise<ToolRun | null> => {
  assertLocalCapable('当前宿主没有本机接口，无法读取运行记录');

  const response = await fetchResponse(`/api/tools/${encodeURIComponent(id)}/last-run`, {
    ...runRequestOptions('读取最近一次日志失败'),
    allowNotFound: true,
    method: 'GET',
  });

  if (response.status === 404) {
    return null;
  }

  const parsed = parseToolRun(await readJson(response, '运行记录'));

  if (parsed === null) {
    throw new Error('运行记录格式不符合预期');
  }

  return parsed;
};
