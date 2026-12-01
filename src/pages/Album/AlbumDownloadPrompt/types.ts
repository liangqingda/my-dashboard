/**
 * 云端视频下载确认的入参。
 */

/** 一条云端视频的下载确认 */
export type AlbumDownloadPromptProps = {
  /** 是否打开 */
  opened: boolean;
  /** 视频原名，正文里点名是哪一条 */
  itemName: string;
  /** 正在拉取：按钮 loading、取消禁用 */
  exporting: boolean;
  /** 拉取失败原因；null 表示还没出错 */
  error: string | null;
  /** 开始拉取 */
  onDownload: () => void;
  /** 取消（不下载） */
  onCancel: () => void;
};
