/**
 * 列表里的一条笔记摘要：列表页只消费这些字段，正文不随列表下发。
 * 派生字段（分类键、知识点、更新时间、下次复习）由读盘侧的插件解析好，
 * 前端不再重复扫正文（口径见 `docs/local-repo-data.md`）。
 */
export type NoteSummary = {
  /** 相对笔记目录的路径，如 errors/errors-back-west-spacing.md */
  name: string;
  /** 正文记录 ID（`errors:xxx`），双链按它定位；取不到为空串 */
  recordId: string;
  /** 分类键，如 errors；正文记录 ID 优先，文件名兜底 */
  categoryKey: string;
  /** 下次复习时间（ISO 串）；没排期（字段缺失 / 已掌握）时为 null */
  nextReviewAt: string | null;
  /** 目标知识点（摘自正文基础信息表）；缺失时为空串 */
  topic: string;
  /** 笔记更新时间（ISO 串）；正文里的「笔记更新时间」优先，缺失时回落文件 mtime */
  updatedAt: string;
  /**
   * 是否已归档（文件在 `learning-record-notes/archived/` 里）。
   * 归档只挪位置、不改名，分类键仍是文件名里那个前缀，所以分组显示时靠这个字段把它挑出来。
   */
  mastered: boolean;
};
