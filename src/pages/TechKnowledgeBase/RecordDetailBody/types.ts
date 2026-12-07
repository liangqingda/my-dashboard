import type { TechRecord } from '@/utils/tech-notes';

/** 详情正文的取数状态 */
export type DetailState = {
  detail: TechRecord | null;
  error: string | null;
  loading: boolean;
};

/** 详情正文组件的入参 */
export type RecordDetailBodyProps = {
  /** 当前打开的记录 ID */
  recordId: string;
};
