import type { FreeModalBack } from '@/components/modals/FreeModal/types';
import type {
  MarkdownPreviewDocuments,
  MarkdownPreviewNoteLink,
} from '@/components/modals/MarkdownPreviewModal';

/** 后备阅读窗归一后的当前笔记身份（英语摘要 / 技术记录各自有多余字段，壳层只取这里要用的） */
export type DockMarkdownActive = {
  name?: string;
  note?: string;
  title?: string;
};

/**
 * 两个仓库后备 adapter 归一后的阅读状态。
 *
 * 写操作槽位（保存 / 删除）只在英语 adapter 上提供，技术侧只读，
 * 不进这份公共类型；英语壳层直接消费自己 adapter 返回的写动作。
 */
export type DockMarkdownNote = {
  /** 当前打开的摘要或记录；null 表示还没读到（索引在途或索引里匹配不到） */
  active: DockMarkdownActive | null;
  /** 正文；null 表示还在取 */
  content: string | null;
  /** 索引是否还在取：索引回来之前，「匹配不到」只是暂时的，不能按「笔记已不在仓库」兜底 */
  indexLoading: boolean;
  /** 文件列表（当前索引这几篇） */
  documents: MarkdownPreviewDocuments | undefined;
  /** 正文双链内链：按记录 id 打开指向的那篇；没有可用记录集时为 undefined */
  noteLink: MarkdownPreviewNoteLink | undefined;
  /** 引用层（双链点开的那篇）的返回按钮；底层篇为 undefined，翻篇 / 计数已按引用模式收掉。关闭（Esc / X / 空格）与它同一口径，不收录这一层 */
  back?: FreeModalBack | undefined;
  /** 索引读失败的原因；null 表示没有读失败 */
  error: string | null;
  /** 正文是否还在取 */
  loading: boolean;
  onNext: (() => void) | null;
  onPrevious: (() => void) | null;
  position: { index: number; total: number } | undefined;
  relativePath: string | undefined;
  title: string;
};
