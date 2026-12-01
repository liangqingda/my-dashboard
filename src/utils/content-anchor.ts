/**
 * 关窗落点：没换过内容就缩回**点下去的那一点**，换过内容才缩回**现在这一条那一格**。
 *
 * `pointer-origin` 记的是**点开那一刻**的来源，只对「点开、没换过内容」的窗成立——那也是最准的
 * 落点：点的是瓦片里某个按钮，就缩回那个按钮。窗里翻过一篇再关，那一下指的是上一条的点，
 * 所以只有这时候才改成按「当前是这一条」现查页面。页面在每条内容上标一个
 * `data-content-anchor="<内容键>"`（键就是程序坞条目 id 的末段：文件路径 / 笔记相对路径 /
 * 记录 id / 媒体路径），这里只做「键 → 现在那一格」，两个关窗路径（页面弹窗、程序坞里接管的窗）
 * 共用这一份。
 *
 * 查不到（页面没标 / 那一格滚出了视口）也退回打开点，保住「从哪长出来的缩回哪里」，
 * 不因为查不到就整段不播。
 */

import type { MotionRect } from './motion-geometry';
import type { PointerOrigin } from './pointer-origin';
import { resolveOriginRect } from './pointer-origin';

/** 页面声明「这一格是哪条内容」的属性：值是内容键（见上） */
const CONTENT_ANCHOR_ATTRIBUTE = 'data-content-anchor';

const ANCHOR_SELECTOR = `[${CONTENT_ANCHOR_ATTRIBUTE}]`;

/**
 * 元素此刻是否还是个可落点：已卸载的、滚出视口的（窗缩到屏幕外）都不算。
 * 不复用 `pointer-origin` 的尺寸上限——瓦片、整行都能作为落点，它们本来就代表「那一条」。
 */
const rectOf = (element: HTMLElement): MotionRect | null => {
  if (!element.isConnected) {
    return null;
  }

  const rect = element.getBoundingClientRect();

  if (
    rect.width <= 0 ||
    rect.height <= 0 ||
    rect.right <= 0 ||
    rect.bottom <= 0 ||
    rect.left >= window.innerWidth ||
    rect.top >= window.innerHeight
  ) {
    return null;
  }

  return {
    height: rect.height,
    left: rect.left,
    top: rect.top,
    width: rect.width,
  };
};

/** 内容键 → 页面里那一格此刻的矩形；找不到（没标记 / 不在屏上）返回 null */
const findContentAnchorRect = (
  contentKey: string,
): MotionRect | null => {
  const elements = document.querySelectorAll<HTMLElement>(ANCHOR_SELECTOR);

  // 取最后一个可见命中：同一键可能留着上一屏还没卸掉的壳，靠后的才是现在这一份
  let match: MotionRect | null = null;

  elements.forEach((element) => {
    if (element.dataset.contentAnchor !== contentKey) {
      return;
    }

    match = rectOf(element) ?? match;
  });

  return match;
};

/**
 * 关窗落点。两个关窗路径都该调这一处，别再各自 `resolveOriginRect`。
 *
 * @param switchedContentKey 只在**窗里换过内容**时给（当前那一条的内容键）：没换过传 `undefined`，
 *   落点就是打开点（精确到点下去的那个按钮 / 指针）。给了但页面上找不到那一格，仍退回打开点。
 */
export const resolveCloseAnchorRect = (
  origin: PointerOrigin | null,
  switchedContentKey?: string,
): MotionRect | null => {
  const anchored =
    switchedContentKey === undefined
      ? null
      : findContentAnchorRect(switchedContentKey);

  return anchored ?? resolveOriginRect(origin);
};
