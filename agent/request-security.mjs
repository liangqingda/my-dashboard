import { randomBytes, timingSafeEqual } from 'node:crypto';

export const DEFAULT_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://[::1]:3000',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

export function isTrustedOrigin(origin, allowedOrigins = DEFAULT_ORIGINS) {
  if (typeof origin !== 'string') return false;
  try {
    const parsed = new URL(origin);
    return parsed.origin === origin && allowedOrigins.includes(origin);
  } catch {
    return false;
  }
}

export function createRequestSecurity(allowedOrigins = DEFAULT_ORIGINS) {
  const token = randomBytes(32).toString('hex');
  /*
   * Host 白名单跟着来源白名单走：页面用什么域名访问，本机服务就得认它的 Host。
   * 只写死回环会漏掉自定义域名——经 https://dashboard.com 转发进来的请求，
   * Host 是 dashboard.com，会被当成外部主机一律 403（页面所有 /api/agent/* 全挂）。
   */
  const allowedHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
  for (const origin of allowedOrigins) {
    try {
      allowedHosts.add(new URL(origin).hostname);
    } catch {
      /* 非法来源项忽略，不影响其它项 */
    }
  }
  return {
    token,
    authorize(req, res) {
      const deny = (code, message) => {
        const error = new Error(message);
        error.status = 403;
        error.code = code;
        throw error;
      };
      // Validate Host as well as Origin to reject requests routed via foreign hostnames.
      let host;
      try {
        host = new URL(`http://${req.headers.host}`).hostname;
      } catch {
        /* denied below */
      }
      if (!allowedHosts.has(host))
        deny('UNTRUSTED_HOST', '不允许的请求主机');
      const origin = req.headers.origin;
      if (origin !== undefined && !isTrustedOrigin(origin, allowedOrigins))
        deny('UNTRUSTED_ORIGIN', '不允许的请求来源');
      if (req.headers['sec-fetch-site'] === 'cross-site')
        deny('UNTRUSTED_ORIGIN', '不允许跨站请求');
      res.setHeader('Cache-Control', 'no-store');
      if (origin) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
      }
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, X-Dashboard-Token, X-Dashboard-Request',
      );
      if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return;
      const supplied = Buffer.from(
        String(req.headers['x-dashboard-token'] ?? ''),
      );
      const expected = Buffer.from(token);
      if (
        supplied.length !== expected.length ||
        !timingSafeEqual(supplied, expected)
      )
        deny('INVALID_TOKEN', '会话已失效，请重新连接');
    },
  };
}
