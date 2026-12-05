/** 「用外部播放器打开」小图标的入参 */
export type VideoOpenBadgeProps = {
  /** 播放器名（`videoApp`）：提示文案与图标都取自它 */
  app: string;
  /** 文件显示名，只进读屏 */
  name: string;
  /** 点了就交给外部应用（调用方负责收尾，比如记日志 / 报错） */
  onOpen: () => void;
  /**
   * 渲染成什么元素：瓦片上这枚嵌在瓦片本体（按钮）里，只能是 `span`；
   * 表格名称格里它是独立控件，给 `button` 才有键盘可达。
   */
  component?: 'button' | 'span';
  /** 图标边长（px）：默认 22，表格里给小一档 */
  size?: number;
  /** 定位用的追加 class（瓦片里压在体积行，表格里跟名称同行） */
  className?: string;
};
