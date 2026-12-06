/**
 * HTTP 薄封装：全站只在这里拼请求口径、判 ok、解 JSON、收错误信息。
 *
 * 只管 HTTP 与回包形状：缓存、重试、轮询、业务归一化都留在调用方——
 * 往这里塞业务判断，它就会长成第二个框架。
 *
 * 失败回包的口径：中间件与本机 agent 统一回 `{ message, code? }`，
 * `message` 直接进提示，`code` 给调用方分辨（404、`INVALID_TOKEN` 这类）。
 */

// 显式 `.ts`：单测用 Node 原生类型剥离直接跑这一层，不经过 Vite 的 `.js → .ts` 解析
import { localRequestInit } from './app-mode.ts';
import { isObject } from './is-object.ts';

/** 失败回包的形状：`code` 可缺省，缺省时调用方只看 `message` */
type HttpErrorBody = {
  message: string;
  code?: string;
};

/** 请求失败：带上 HTTP 状态与可选业务码，调用方按需分辨 */
export class HttpError extends Error {
  /** HTTP 状态码 */
  readonly status: number;
  /** 回包里的业务码；没有时为 `undefined` */
  readonly code: string | undefined;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}

/** 发请求的选项 */
export type RequestOptions = {
  /** HTTP 方法；默认 GET */
  method?: string;
  /** 有值时按 JSON 发请求：自动序列化并带 `Content-Type` */
  body?: unknown;
  headers?: HeadersInit;
  signal?: AbortSignal;
  /** 资源不存在属于正常分支的调用方传 true：404 原样返回，不抛错 */
  allowNotFound?: boolean;
  /** 非 2xx 且回包没有 message 时的兜底文案；HTTP 状态由本模块追加 */
  failureMessage: string;
};

/** JSON 请求的选项：在请求选项上补形状校验 */
export type JsonRequestOptions<T> = RequestOptions & {
  /** 回包中文名，用于两句固定文案：「X不是有效的 JSON」「X格式不符合预期」 */
  payloadLabel: string;
  /** 形状校验：认不出这条数据时返回 null */
  parse: (payload: unknown) => T | null;
};

/** 读失败回包里的 `message` / `code`；不是 JSON 时两样都缺省 */
const readErrorBody = async (response: Response): Promise<HttpErrorBody> => {
  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    // 代理层直接回文本、或回包被截断时走兜底文案。
  }

  if (!isObject(payload)) {
    return { message: '' };
  }

  const code = typeof payload.code === 'string' && payload.code ? payload.code : undefined;

  return {
    code,
    message: typeof payload.message === 'string' ? payload.message : '',
  };
};

/** 把非 2xx 响应转成 HttpError：优先用回包里的 message / code，读不到走兜底文案 */
export const toHttpError = async (
  response: Response,
  failureMessage: string,
): Promise<HttpError> => {
  const body = await readErrorBody(response);

  return new HttpError(
    response.status,
    body.message || `${failureMessage}（HTTP ${response.status}）`,
    body.code,
  );
};

/**
 * 发一次请求：合并本机请求口径，非 2xx 抛 `HttpError`。
 * 二进制、纯文本回包也走它，拿到 `Response` 自己读。
 */
export const fetchResponse = async (
  url: string,
  options: RequestOptions,
): Promise<Response> => {
  const { allowNotFound = false, body, failureMessage, headers, method, signal } = options;
  const requestHeaders = new Headers(headers);

  if (body !== undefined) {
    requestHeaders.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...localRequestInit(),
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: requestHeaders,
    method,
    signal,
  });

  if (response.ok || (allowNotFound && response.status === 404)) {
    return response;
  }

  throw await toHttpError(response, failureMessage);
};

/** 解响应 JSON；不是合法 JSON 时抛错，`payloadLabel` 传数据名（如「笔记数据」） */
export const readJson = async (
  response: Response,
  payloadLabel: string,
): Promise<unknown> => {
  try {
    return await response.json();
  } catch {
    throw new Error(`${payloadLabel}不是有效的 JSON`);
  }
};

/**
 * 发一次 JSON 请求：`fetchResponse` + 解 JSON + 形状校验。
 * 认不出形状就给「格式不符合预期」，业务归一化仍交给调用方的 `parse`。
 */
export const fetchJson = async <T>(
  url: string,
  options: JsonRequestOptions<T>,
): Promise<T> => {
  const response = await fetchResponse(url, options);
  const payload = await readJson(response, options.payloadLabel);
  const parsed = options.parse(payload);

  if (parsed === null) {
    throw new Error(`${options.payloadLabel}格式不符合预期`);
  }

  return parsed;
};
