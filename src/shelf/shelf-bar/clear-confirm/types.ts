/**
 * 清空置物架确认的入参：架里有几条由调用方数好传进来，开合与两个出口也归调用方。
 */
export type ClearConfirmProps = {
  /** 置物架当前条目数：说明里报「这一次清掉几条」 */
  count: number;
  /** 取消 / 关闭（Esc、遮罩都走它）：只关这一扇，架与编辑态都不动 */
  onCancel: () => void;
  /** 确认清空：真正移除全部条目，动作在 `ShelfProvider` 的 `clear` 里 */
  onConfirm: () => void;
  /** 是否打开 */
  opened: boolean;
};
