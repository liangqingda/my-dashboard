import type { IncomingMessage } from 'node:http';

/** 校验写请求的协议、主机和端口与当前站点一致。 */
export const isSameOrigin = (req: IncomingMessage): boolean => {
  const headers = req.headers as Record<string, string | string[] | undefined>;
  // HTTP/2 把主机名放在 `:authority` 伪头上，Node 的兼容层不会补一份 headers.host
  const rawHost = headers[':authority'] ?? headers.host;
  const rawOrigin = headers.origin;
  const host = Array.isArray(rawHost) ? rawHost[0] : rawHost;
  const origin = Array.isArray(rawOrigin) ? rawOrigin[0] : rawOrigin;

  if (typeof origin !== 'string' || typeof host !== 'string' || !host) {
    return false;
  }

  try {
    const url = new URL(origin);
    const secure = (req.socket as { encrypted?: boolean }).encrypted === true;

    return url.protocol === (secure ? 'https:' : 'http:') && url.host === host;
  } catch {
    return false;
  }
};
