/**
 * 弹层面板底部收尾的入参：只描述「能不能点、点了做什么、现在是不是滚动中」，
 * 长什么样由组件统一给（Mantine `Button` subtle 小号，上边框常态分隔）。
 */
export type FreePanelFooterProps = {
  /** 无条件可清时置灰；口径由调用方判断（这里不猜「有没有生效」） */
  disabled: boolean;
  /** 点「重置」：清条件的具体动作归调用方 */
  onReset: () => void;
  /**
   * 上方内容是否还能继续往下滚，默认 `false`。
   * 能滚时上边框换成向上软影（还在滚动，边框等于假的边界）；到底后回到常态上边框。
   */
  scrolling?: boolean;
  /** 落到外壳行上的类名：调用方用来锁底部固定 / 不收缩等布局 */
  className?: string;
};
