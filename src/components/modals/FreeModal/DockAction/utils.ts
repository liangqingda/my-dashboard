/**
 * 收坞按钮的三档口径：文案与 tip 一起给，别让「加进去」和「关掉再收进去」混成一句话。
 */

/** 当前内容已收录一律「最小化」；未收录时按设置分两档：只加入 / 收进并关闭 */
export type DockActionText = {
  /** aria-label 与按钮含义 */
  label: string;
  /** 悬停提示（只有真要收起窗口的两档挂 `⌘M`） */
  tooltipLabel: string;
};

type DockActionTextParams = {
  /** 窗里正在显示的内容已在坞里：再点就是把窗收回它挂着的图标 */
  collected: boolean;
  /** 当前内容未收录且设置选了「只加入程序坞」：只加条目、不关窗 */
  collectOnly: boolean;
};

export const dockActionTextOf = ({
  collected,
  collectOnly,
}: DockActionTextParams): DockActionText => {
  if (collected) {
    return {
      label: '最小化到程序坞',
      tooltipLabel: '最小化到程序坞（⌘M）',
    };
  }

  if (collectOnly) {
    return {
      label: '加入程序坞',
      tooltipLabel: '加入程序坞（不关闭弹窗）',
    };
  }

  return {
    label: '关闭并收起到程序坞',
    tooltipLabel: '关闭并收起到程序坞（⌘M）',
  };
};
