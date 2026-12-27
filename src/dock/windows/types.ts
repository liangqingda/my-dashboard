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
  /** 文件列表（当前索引这几篇） */
  documents: MarkdownPreviewDocuments | undefined;
  /** 正文双链内链：按记录 id 打开指向的那篇；没有可用记录集时为 undefined */
  noteLink: MarkdownPreviewNoteLink | undefined;
  /** 索引读失败的原因；null 表示没有读失败 */
  error: string | null;
  /** 正文是否还在取 */
  loading: boolean;
  onNext: (() => void) | null;
  onPrevious: (() => void) | null;
  position: { index: number; total: number } | undefined;
  /**
   * 重读这一篇正文：子区块窗的刷新按钮也走它——刷的是区块所属的那篇笔记，
   * 再由解析函数切回同一段。
   */
  refresh: () => Promise<void>;
  relativePath: string | undefined;
  title: string;
};
