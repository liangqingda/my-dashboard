import type { RecordDetail } from '../types';

/** 详情主体：按 ID 自己取数，挂载即开始（父级用 key=recordId 保证换一条就重新挂载） */
export type RecordDetailBodyProps = {
  /** 要查看的记录 ID（不会为 null） */
  recordId: string;
  /**
   * 先别出取数转圈：预览换块用滑动过渡时，新记录一开始取数就在滑入的纸面上转圈。
   * 传 `true` 时只压住加载提示，取数照旧，滑动收场由调用方放回。默认 `false`。
   */
  deferLoading?: boolean;
};

/** 详情主体的加载结果 */
export type DetailState = {
  detail: RecordDetail | null;
  error: string | null;
  loading: boolean;
};
