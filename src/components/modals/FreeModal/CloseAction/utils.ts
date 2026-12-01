/**
 * X 的文案口径：这一下到底是「关闭」还是只「从程序坞移除」。
 */

/** X 的文案入参：已收录连条目一起删；坞窗摘掉这一颗后还留着窗时只摘图标 */
export type CloseActionLabelParams = {
  /** 这一窗已收录：X 会连坞里那条一起删 */
  docked: boolean;
  /** 摘掉这一颗后窗还留着（坞窗、且坞里还有别的条目可切） */
  keepsWindow: boolean;
  /** 未收录时的普通关闭文案（业务可覆盖） */
  fallback: string;
};

export const closeActionLabelOf = ({
  docked,
  keepsWindow,
  fallback,
}: CloseActionLabelParams): string => {
  if (!docked) {
    return fallback;
  }

  return keepsWindow ? '从程序坞移除' : '关闭并从程序坞移除';
};
