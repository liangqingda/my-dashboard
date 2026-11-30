/**
 * 相册状态占位的入参。
 */

/** 相册状态占位 */
export type AlbumStatesProps = {
  /** 取数进行中：画骨架 */
  loading: boolean;
  /** 读取失败原因；非空优先于其它状态 */
  error: string | null;
  /** 失败原因是没拿到完全磁盘访问权限：画授权指引 */
  permission: boolean;
  /** 图库里一条媒体都没有 */
  empty: boolean;
  /** 重试读取 */
  onRetry: () => void;
  /** 瓦片宽度档位：骨架按同一列宽基准排列 */
  tileWidth: number;
};
