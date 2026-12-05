/** 视频「用外部播放器打开」按钮的入参 */
export type VideoOpenButtonProps = {
  /** 播放器名（`videoApp`）：提示文案与图标都取自它 */
  app: string;
  /** 视频显示名，只进读屏 */
  name: string;
  /** 点了就交给外部应用 */
  onOpen: () => void;
  /** 压在缩略图上的一组按钮走浅字档（表格裸排传 false） */
  tipDark?: boolean;
};
