/**
 * 收坞按钮的入参。
 */

/** header 收坞按钮：动作与提示文案由 `canRemove` / `collectOnly` 两档状态推出 */
export type DockActionProps = {
  /** 条目已在程序坞里（含从坞恢复的窗）：再点就是最小化 */
  canRemove: boolean;
  /** 未收录且设置选了「只加入程序坞」：动作只加条目、不关窗 */
  collectOnly: boolean;
  /** 坞满员 / 这一窗不允许收坞时禁用 */
  disabled: boolean;
  /** 图标边长 */
  iconSize: number;
  /** 图标线宽 */
  iconStroke: number;
  /** 点一下：加条目或收起窗口 */
  onClick: () => void;
  /** header 压在媒体画面上时用深底浅字 */
  tipDark: boolean;
};
