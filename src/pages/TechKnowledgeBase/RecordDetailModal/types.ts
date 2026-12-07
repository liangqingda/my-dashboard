import type { FreeModalNav } from '@/components/modals/FreeModal/types';

/** 技术记录详情弹窗的入参 */
export type RecordDetailModalProps = {
  /** 当前打开的记录 ID；null 表示关着 */
  recordId: string | null;
  /** 弹窗标题：取列表摘要 */
  title: string | null;
  /** 翻篇导航（范围是全部筛选结果） */
  nav?: FreeModalNav;
  /** 关闭详情 */
  onClose: () => void;
};
