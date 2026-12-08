/**
 * 读一个 JSON 请求体（开发服务器的写接口共用）。
 *
 * 上限 1MB：这些接口只收「改哪个文件、改成什么状态」这类小载荷，超大请求直接拒掉，
 * 不给服务端攒一个整包进内存的机会。
 */

import type { IncomingMessage as HttpRequest } from 'node:http';

/** 请求体上限（字符数） */
const MAX_BODY_LENGTH = 1_000_000;

/**
 * 把请求体读完并解析成 JSON。
 *
 * @param req 原始请求
 * @returns 解析后的任意 JSON 值；调用方自己再按 `isObject` 收窄
 * @throws 请求体过大、不是有效 JSON：消息可直接给用户看
 */
export const readJsonBody = async (req: HttpRequest): Promise<unknown> => {
  let body = '';

  for await (const chunk of req) {
    body += chunk;

    if (body.length > MAX_BODY_LENGTH) {
      throw new Error('请求体过大');
    }
  }

  try {
    return JSON.parse(body);
  } catch {
    throw new Error('请求体不是有效的 JSON');
  }
};