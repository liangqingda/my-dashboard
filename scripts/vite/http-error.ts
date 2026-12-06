/**
 * 中间件共用的错误码：Error 上挂一个 `code`，路由壳按它归类 HTTP 状态码，
 * 失败回包再带出去（`{ message, code }`），页面据此分辨失败类型。
 *
 * Node 的 fs / 系统错误本来就有 `code`（`ENOENT` / `EACCES` …），这里只补
 * 「自己造的错误」，并给各处一个统一的取值入口，不再每个模块抄一份。
 */

/** 带 `code` 的错误：路由壳按它归类状态码，回包也带上它 */
export const withCode = (message: string, code: string): Error => {
  const error = new Error(message) as Error & { code?: string };

  error.code = code;

  return error;
};

/** 取错误上的 `code`；不是错误对象时返回空串 */
export const errorCode = (error: unknown): string =>
  error && typeof error === 'object' && 'code' in error
    ? String((error as { code: unknown }).code)
    : '';