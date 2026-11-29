import { formatFileSize } from '../utils/files';

/**
 * 确认窗里那句「要下多少」的文案：没有下载体量就整句不出现；
 * 正在下载时转成进行时，让用户知道按钮为什么还在转。
 */
export const describeDownloadHint = (
  downloadBytes: number | undefined,
  loading: boolean,
): string | null => {
  if (downloadBytes === undefined) {
    return null;
  }

  const size = formatFileSize(downloadBytes);

  return loading
    ? `正在下载高清素材（约 ${size}）并设置，可能要等一两分钟…`
    : `本机现在只有一张 214×130 的预览图：确定后会先下载约 ${size} 的高清素材，再设为墙纸。`;
};
