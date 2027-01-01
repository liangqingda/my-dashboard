/**
 * 收架按钮的两档口径：文案与 tip 一起给，别让「加进去」和「移除」混成一句话。
 * 没有「关闭并收起到置物架」那一档：这颗按钮只加条目、不动窗，收起归窗自己的关闭动作。
 */

/** 当前内容已收录一律「从置物架移除」，未收录就是「加入置物架」 */
export type ShelfActionText = {
  /** aria-label 与按钮含义 */
  label: string;
  /** 悬停提示（「加入置物架」这一档挂键位 `M`） */
  tooltipLabel: string;
};

type ShelfActionTextOptions = {
  /** 窗里正在显示的内容已在架里：再点就是只把这颗图标摘掉，窗留在原地 */
  collected: boolean;
};

export const shelfActionTextOf = ({
  collected,
}: ShelfActionTextOptions): ShelfActionText =>
  collected
    ? {
        label: '从置物架移除',
        tooltipLabel: '从置物架移除',
      }
    : {
        label: '加入置物架',
        tooltipLabel: '加入置物架（M）',
      };
