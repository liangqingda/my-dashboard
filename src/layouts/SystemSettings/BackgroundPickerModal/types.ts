/**
 * 背景选择弹窗的 props。
 */

/** 弹窗入参：当前选中的背景与「选好了」的回传 */
export type BackgroundPickerModalProps = {
  /** 是否打开 */
  opened: boolean;
  /** 当前背景图绝对路径；`null` 表示还没设 */
  value: string | null;
  /** 选中一张图：由设置层落盘，弹窗自己收掉 */
  onChange: (path: string) => void;
  /** 关窗 */
  onClose: () => void;
};
