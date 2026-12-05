/**
 * 图标轨的图标来源：目录项没有自带图标，标题文本行首的那个 emoji 就是它的图标。
 *
 * 英语笔记的标题几乎都以 emoji 打头（`## 📋 基础信息`、`## 🧩 练习「serve…」`），
 * 取出来当图标既不必另加字段，也与目录列里读到的行首符号一致；
 * 没有 emoji 的标题由调用方回退到默认的标题图标。
 */

/**
 * 行首图标：一个 emoji，连同它的变体选择符（`️`）、键帽、肤色修饰与 ZWJ 组合算作一个。
 * 只认行首——正文中间随手打的 emoji 不是这一项的图标。
 */
const LEADING_EMOJI =
  /^\p{Extended_Pictographic}(?:\uFE0F|\uFE0E|\u20E3|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*/u;

/**
 * 取标题行首的 emoji。
 *
 * @param text 标题纯文本（与目录列屏上读到的是同一份）
 * @returns 行首 emoji；没有时返回 `null`，调用方回退到默认图标
 */
export const leadingHeadingIcon = (text: string): string | null =>
  text.match(LEADING_EMOJI)?.[0] ?? null;
