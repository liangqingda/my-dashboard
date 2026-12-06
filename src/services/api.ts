/**
 * 本机服务模块的接口访问层。
 * 通过 Vite 的 /api 代理访问本地 agent（agent/server.mjs，默认 8787）。
 */

import { AGENT_RECOVERY_INTERVAL, AGENT_RECOVERY_TIMEOUT } from '@/services/constants';
import type {
  BuildOutcome,
  CliCommand,
  LogKind,
  RuntimeInfo,
  ServiceStatus,
} from '@/services/types';
import { isLocalCapable } from '@/utils/app-mode';
import { fetchResponse, HttpError } from '@/utils/http';

/** agent 基础路径（经 Vite 代理转发到本机 agent） */
const BASE = '/api';

let session: Promise<string> | undefined;

const getToken = () => {
  session ??= fetchSession()
    .then(async (response) => {
      if (!response.ok) {
        throw new Error('无法建立本机会话，请重新连接');
      }

      const body = (await response.json()) as { token: string };

      if (typeof body.token !== 'string' || !body.token) {
        throw new Error('本机会话无效，请重新连接');
      }

      return body.token;
    })
    .catch((error: unknown) => {
      session = undefined;
      throw error;
    });

  return session;
};

async function fetchSession(): Promise<Response> {
  const load = () =>
    fetch(`${BASE}/session`, {
      signal: AbortSignal.timeout(10_000),
      cache: 'no-store',
    });
  const response = await load();

  if (response.status !== 404) {
    return response;
  }

  if (!isLocalCapable()) {
    throw new Error('本机服务版本过旧，请重启 agent 后重试');
  }

  // Reconcile a live legacy agent before sending any service command.
  await startAgent();

  return load();
}

/**
 * A rejected token is safe to retry: authorization runs before any side effect.
 * 状态码与业务码由 `fetchResponse` 统一收口，这里只处理「令牌失效」这一次重试。
 */
async function requestAgent<T>(
  path: string,
  init?: RequestInit,
  retry = true,
): Promise<T> {
  const mutation = init?.method === 'POST';
  const bootstrap = path === '/agent/start';
  const headers = new Headers(init?.headers);

  if (mutation) {
    headers.set('X-Dashboard-Request', '1');

    if (!bootstrap) {
      headers.set('X-Dashboard-Token', await getToken());
    }
  }

  let response: Response;

  try {
    response = await fetchResponse(`${BASE}${path}`, {
      headers,
      method: init?.method,
      signal: init?.signal ?? AbortSignal.timeout(mutation ? 75_000 : 10_000),
      failureMessage: '请求失败',
    });
  } catch (error) {
    if (error instanceof HttpError && error.code === 'INVALID_TOKEN' && retry) {
      session = undefined;

      return requestAgent<T>(path, init, false);
    }

    throw error;
  }

  if (path === '/agent/restart') {
    session = undefined;
  }

  return (await response.json()) as T;
}

/** 获取所有服务的状态快照 */
export const fetchServices = (): Promise<ServiceStatus[]> =>
  requestAgent<ServiceStatus[]>('/services');

/**
 * 获取运行时信息（宿主模式与端口、入口层 443 / 80 / 证书）。
 * 由 Vite 中间件应答，不经过 agent：agent 离线时这几项照样能读到。
 *
 * @param signal 取消信号：新请求顶替或页面卸载时作废这次读取
 */
export const fetchRuntime = (signal?: AbortSignal): Promise<RuntimeInfo> =>
  requestAgent<RuntimeInfo>('/runtime', signal ? { signal } : undefined);

/**
 * 触发一次生产构建：宿主中间件执行 `vite build`，产物落回 `dist/`，刷新页面即生效。
 *
 * 不走 agent 的会话令牌（这条接口不归 agent），只要求同源 + `X-Dashboard-Request`；
 * 同一时刻只允许一个构建，重复触发由后端回 409。
 */
export const buildApp = async (): Promise<BuildOutcome> => {
  if (!isLocalCapable()) {
    throw new Error('当前宿主没有本机接口，无法构建');
  }

  const response = await fetchResponse('/api/build', {
    failureMessage: '构建请求失败',
    headers: { 'X-Dashboard-Request': '1' },
    method: 'POST',
    signal: AbortSignal.timeout(200_000),
  });

  return (await response.json()) as BuildOutcome;
};

/** 获取单个服务的日志尾部 */
export const fetchServiceLog = (
  id: string,
  lines = 80,
  kind: LogKind = 'service',
  signal?: AbortSignal,
) =>
  requestAgent<{ id: string; log: string; lines: number }>(
    `/services/${encodeURIComponent(id)}/log?lines=${lines}&kind=${kind}`,
    { signal },
  );

/** 清空单个服务的日志文件 */
export const clearServiceLog = (id: string, kind: LogKind = 'service') =>
  requestAgent<{ id: string; cleared: boolean }>(
    `/services/${encodeURIComponent(id)}/log/clear?kind=${kind}`,
    { method: 'POST' },
  );

/** 获取 ~/.zshrc 中的全局 CLI 命令（自动发现新增命令） */
export const fetchCliCommands = () =>
  requestAgent<{ commands: CliCommand[]; source: string }>('/cli-commands');

/** 启动服务 */
export const startService = (id: string) =>
  requestAgent<{ id: string; started?: boolean; alreadyRunning?: boolean }>(
    `/services/${encodeURIComponent(id)}/start`,
    { method: 'POST' },
  );

/** 停止服务 */
export const stopService = (id: string) =>
  requestAgent<{ id: string; stopped?: boolean; remaining?: number[] }>(
    `/services/${encodeURIComponent(id)}/stop`,
    { method: 'POST' },
  );

export const restartService = (id: string) =>
  requestAgent<{ id: string; started?: boolean }>(
    `/services/${encodeURIComponent(id)}/restart`,
    { method: 'POST' },
  );

/** 重新部署服务（如构建并上传到 CloudBase） */
export const deployService = (id: string) =>
  requestAgent<{ id: string; deploying: boolean; alreadyDeploying?: boolean }>(
    `/services/${encodeURIComponent(id)}/deploy`,
    { method: 'POST' },
  );

/** 重启本地 agent；接口在新进程就绪后返回。 */
export const restartAgent = () =>
  requestAgent<{ restarted: boolean }>('/agent/restart', { method: 'POST' });

/** 通过开发服务器启动 agent，等待其就绪。 */
export const startAgent = () =>
  requestAgent<{ started: boolean }>('/agent/start', { method: 'POST' });

/** 探一次健康检查：代理还没恢复时 fetch 会直接抛错 */
const probeHealth = async (): Promise<boolean> => {
  try {
    const response = await fetch(`${BASE}/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2_000),
    });

    return response.ok;
  } catch {
    return false;
  }
};

const waitForHealth = async (deadline: number): Promise<boolean> => {
  if (await probeHealth()) {
    return true;
  }

  if (Date.now() >= deadline) {
    return false;
  }

  await new Promise((resolve) => {
    setTimeout(resolve, AGENT_RECOVERY_INTERVAL);
  });

  return waitForHealth(deadline);
};

/**
 * 轮询 /api/health，直到本机服务重新可用；超时返回 false。
 * 重启工作台自身会先切断页面到 dev server 的代理，dev server 起来后才有响应。
 */
export const waitForAgentOnline = (
  timeoutMs = AGENT_RECOVERY_TIMEOUT,
): Promise<boolean> => waitForHealth(Date.now() + timeoutMs);
