/**
 * 运行时 id：服务操作日志这类一次性条目的键。
 *
 * `crypto.randomUUID` 只在安全上下文（https / localhost / 127.0.0.1）里存在，
 * 用 http 打开自定义域名（dashboard.com）时它是 undefined，直接调用会抛
 * `TypeError`——而 `vite preview` 正是用这个域名访问，dev 的 localhost 又恰好
 * 是安全上下文，所以只在构建产物的访问方式下复现。`getRandomValues` 不受
 * 安全上下文限制，这里用它拼一个同格式的 v4 UUID 兜底。
 */

/** 用 getRandomValues 拼 v4 UUID：任何 http 页面都能用 */
const fallbackId = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));

  // 按 RFC 4122 v4 打版本号与变体位
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

/**
 * 生成一个 id。
 *
 * @returns 安全上下文下是标准 UUID；http 域名下是同样格式的随机串
 */
export const createId = (): string =>
  typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : fallbackId();
