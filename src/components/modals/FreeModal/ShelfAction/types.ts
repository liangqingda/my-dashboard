/**
 * 收架按钮的入参。
 */

/** header 收架按钮：动作与提示文案按「当前内容在不在架里」两档推出 */
export type ShelfActionProps = {
  /** 窗里**正在显示的内容**已在置物架里：再点就是把它从置物架移除（只摘图标、窗不动） */
  collected: boolean;
  /** 这一窗此刻不允许收架（编辑中、上层确认开着）时禁用；条数不在这条判据里——整架不设上限 */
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
