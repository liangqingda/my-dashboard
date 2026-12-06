/**
 * 收坞按钮的三档口径：文案与 tip 一起给，别让「加进去」「移除」「关掉再收进去」混成一句话。
 */

/** 当前内容已收录一律「从程序坞移除」；未收录时按设置分两档：只加入 / 收进并关闭 */
export type DockActionText = {
  /** aria-label 与按钮含义 */
  label: string;
  /** 悬停提示（只有「加入程序坞」这一档挂键位 `M`） */
  tooltipLabel: string;
};

type DockActionTextOptions = {
  /** 窗里正在显示的内容已在坞里：再点就是只把这颗图标摘掉，窗留在原地 */
  collected: boolean;
  /** 当前内容未收录且设置选了「只加入程序坞」：只加条目、不关窗 */
  collectOnly: boolean;
};

export const dockActionTextOf = ({
  collected,
  collectOnly,
}: DockActionTextOptions): DockActionText => {
  if (collected) {
    return {
      label: '从程序坞移除',
      tooltipLabel: '从程序坞移除',
    };
  }

  if (collectOnly) {
    return {
      label: '加入程序坞',
      tooltipLabel: '加入程序坞（M）',
    };
  }

  return {
    label: '关闭并收起到程序坞',
    tooltipLabel: '关闭并收起到程序坞',
  };
};
