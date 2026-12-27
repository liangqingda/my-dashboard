/**
 * 收坞按钮的两档口径：文案与 tip 一起给，别让「加进去」和「移除」混成一句话。
 * 没有「关闭并收起到程序坞」那一档：这颗按钮只加条目、不动窗，收起归窗自己的关闭动作。
 */

/** 当前内容已收录一律「从程序坞移除」，未收录就是「加入程序坞」 */
export type DockActionText = {
  /** aria-label 与按钮含义 */
  label: string;
  /** 悬停提示（「加入程序坞」这一档挂键位 `M`） */
  tooltipLabel: string;
};

type DockActionTextOptions = {
  /** 窗里正在显示的内容已在坞里：再点就是从程序坞摘掉它（坞窗连窗一起关，页面弹窗只摘图标） */
  collected: boolean;
};

export const dockActionTextOf = ({
  collected,
}: DockActionTextOptions): DockActionText =>
  collected
    ? {
        label: '从程序坞移除',
        tooltipLabel: '从程序坞移除',
      }
    : {
        label: '加入程序坞',
        tooltipLabel: '加入程序坞（M）',
      };
