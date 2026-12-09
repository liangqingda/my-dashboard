/**
 * 英语笔记模块的类型定义。
 * 笔记来源为 learn-english 仓库的 learning-record-notes/*.md。
 */

import type { MarkdownPreviewFilter } from '@/components/modals/MarkdownPreviewModal/types/filter';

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
   * 是否已标熟归档（文件在 `learning-record-notes/mastered/` 里）。
   * 标熟只挪位置、不改名，分类键仍是文件名里那个前缀，所以分组显示时靠这个字段把它挑出来。
   */
  mastered: boolean;
};

/**
 * 按名取到的一篇正文。
 * 开发态接口顺带回最新摘要（保存后分类 / 知识点 / 时间可能一起变），
 * 静态快照只有正文，摘要继续用列表里那条。
 */
export type NoteBody = {
  /** 相对笔记目录的路径 */
  name: string;
  /** Markdown 原文 */
  content: string;
  /** 最新摘要；静态快照下为 null */
  summary: NoteSummary | null;
};

/** 一次读取得到的笔记集合 */
export type EnglishNotesSnapshot = {
  /** 全部笔记摘要，按笔记更新时间倒序 */
  notes: NoteSummary[];
  /** 记录仓库声明的分类清单（键、标题、顺序、是否展示），缺失时为空数组 */
  categories: NoteCategory[];
};

/** 笔记列表的展示形式：分列看板 / 表格平铺 */
export type NotesViewMode = 'board' | 'table';

/** 展示形式 hook 暴露的状态与动作（见 `hooks/useNotesViewMode.ts`） */
export type UseNotesViewModeResult = {
  /** 当前展示形式 */
  view: NotesViewMode;
  /** 当前是否为分列看板（图标与提示文案都按「切过去是什么」写） */
  isBoardView: boolean;
  /** 已经挂载过的展示形式：切过的都留着，来回切只切显隐 */
  mounted: Record<NotesViewMode, boolean>;
  /** 在两种展示形式之间切换 */
  toggle: () => void;
};

/**
 * 一个分类：键来自笔记正文的记录 ID 前缀（如 `errors:xxx` → `errors`），
 * 中文标题与顺序来自记录仓库的分类清单，本项目只负责读取。
 */
export type NoteCategory = {
  /** 分类键，如 errors */
  key: string;
  /** 列标题与表格「分类」单元格的文案 */
  label: string;
  /** 记录仓库声明该分类不在看板与表格里展示（如套题 paper）；缺省即展示 */
  hidden?: boolean;
};

/** 看板的一列：分类 + 该列按「笔记更新时间」倒序排列的笔记 */
export type NoteColumn = NoteCategory & {
  /** 本列笔记摘要，按笔记更新时间倒序（新的在前）；空列也会返回，方便区分「整目录为空」与「这列为空」 */
  notes: NoteSummary[];
};

/**
 * 一次算好、看板与表格共用的分类方案：
 * 有哪些列、每列的标题、列之间的顺序，以及某篇笔记的分类是否要在页面上展示。
 */
export type NoteCategoryPlan = {
  /** 展示用的分类列，顺序即看板列顺序与表格「分类」列的排序顺序 */
  columns: NoteCategory[];
  /** 分类键 → 中文标题 */
  labels: ReadonlyMap<string, string>;
  /** 分类键 → 在列顺序里的下标 */
  orders: ReadonlyMap<string, number>;
  /** 该分类键是否要在看板 / 表格里展示 */
  isVisible: (key: string) => boolean;
};

/** 表格平铺的一行：一行一篇笔记，分类、目标知识点与两个时间作为单元格内容 */
export type NoteRow = {
  /** 这一行对应的笔记摘要 */
  note: NoteSummary;
  /** 分类键，如 errors；排序按分类清单里的声明顺序 */
  categoryKey: string;
  /** 分类中文标题，如「错题」 */
  categoryLabel: string;
  /** 目标知识点（摘自正文基础信息表）；缺失时为空串 */
  topicLabel: string;
  /** 「下次复习」文案；没排期时为空串 */
  nextReviewLabel: string;
  /** 「下次复习」时间戳（毫秒），0 表示没排期；排序用 */
  nextReviewAt: number;
  /** 「笔记更新时间」文案；时间未知时为空串 */
  updatedLabel: string;
  /** 「笔记更新时间」时间戳（毫秒），0 表示未知；排序用 */
  updatedAt: number;
};

/**
 * 分组显示时表格的一段：段标题 + 段内按当前排序排好的行。
 *
 * 段的顺序与看板列同源（记录仓库的分类清单），已掌握固定成最后一段；
 * 段内的顺序仍按表头当前排序走，不另排一套。
 */
export type NoteRowGroup = {
  /** 段键：分类键，或已掌握那一组的 `MASTERED_GROUP_KEY` */
  key: string;
  /** 段标题，如「错题」「已掌握」 */
  label: string;
  /** 段内的行（沿用当前排序） */
  rows: NoteRow[];
};

/** 表格可排序的列 */
export type NoteSortKey = 'category' | 'nextReview' | 'updated';

/** 升序 / 倒序 */
export type SortDirection = 'asc' | 'desc';

/** 表格当前的排序状态 */
export type NotesSort = {
  /** 按哪一列排 */
  key: NoteSortKey;
  /** 排序方向 */
  direction: SortDirection;
};

/** 保存后自动提交到记录仓库的结果 */
export type SavedNoteResult = {
  /** 自动提交失败的原因；成功或没有可提交内容时为空 */
  commitError?: string;
  /** 自动提交的短 hash */
  commitHash?: string;
};

/** 标熟 / 取消标熟后插件返回的结果：挪到哪、有没有真的挪、提交状态 */
export type NoteMasteryResult = {
  /** 挪动后的位置，如 `mastered/errors-a.md` 或 `errors/errors-a.md` */
  name: string;
  /** 变更后的状态：true 表示已在归档目录里 */
  mastered: boolean;
  /** 这次是否真的挪了文件；false 表示它本来就是要的那个状态 */
  moved: boolean;
  /** 自动提交失败的原因；成功或没有可提交内容时为空 */
  commitError?: string;
  /** 自动提交的短 hash */
  commitHash?: string;
};

/** 删除笔记后插件返回的结果：记录删没删 + 自动提交 / 推送的状态 */
/** 删除范围：Markdown 与 Record 各能单独留下，所以一共三种 */
export type NoteDeleteMode = 'both' | 'markdown' | 'record';

export type DeletedNoteResult = {
  /** 这篇笔记的 Markdown 这次删掉了没有 */
  noteDeleted: boolean;
  /** 记录仓库里有没有删掉对应的学习记录；false 表示这篇没有记录（或记录已经不在库里） */
  recordDeleted: boolean;
  /** 这次只删了 md、记录按用户要求留着了；false 表示没有可保留的记录 */
  recordKept: boolean;
  /** 学习记录删失败的原因（md 那时已经删掉了，这个不能一起吞掉） */
  recordError?: string;
  /** 自动提交失败的原因；成功或没有可提交内容时为空 */
  commitError?: string;
  /** 自动提交的短 hash */
  commitHash?: string;
  /** 自动推送失败的原因：没配上游分支，或 git push 自己报的错 */
  pushError?: string;
};

/** 笔记读取 hook 暴露的状态 */
export type UseEnglishNotesResult = {
  /** 全部笔记摘要，按笔记更新时间倒序 */
  notes: NoteSummary[];
  /** 记录仓库声明的分类清单；读取失败时保留上一次的结果 */
  categories: NoteCategory[];
  /** 是否正在读取 */
  loading: boolean;
  /** 读取失败的原因 */
  error: string | null;
  /** 重新读取一次（带动画与 loading 态） */
  refresh: () => void;
  /** 静默重新读取全部笔记：不改 loading；失败会 reject，供页面刷新订阅方提示「刷新失败」 */
  reload: () => Promise<void>;
  /** 用单篇的最新摘要替换列表里的那一条（保存后分类 / 知识点 / 时间可能变；不在列表里就插到最前） */
  applySummary: (summary: NoteSummary) => void;
  /** 从列表里去掉一篇（删除后不必整页重拉） */
  removeSummary: (name: string) => void;
};

/**
 * 标熟 / 取消标熟：把当前这一篇在 `learning-record-notes/mastered/` 与分类目录之间挪
 * （见 `hooks/useActiveNote.ts`）。
 *
 * 只挪位置、不改名，所以记录 ID、复习索引与按路径引用的东西都不变；
 * 页面这一侧只负责「先问一句、再调接口、成了就关窗并让列表重取」。两个方向共用一套状态：
 * 勾上就标熟、取消勾就挪回分类目录。
 */
export type UseNoteMasteryResult = {
  /** 当前这一篇是否已经在归档目录里（勾选框的勾选态） */
  mastered: boolean;
  /** 二次确认层是否打开 */
  confirming: boolean;
  /** 是否正在挪文件：确认按钮 loading，期间整扇窗关不掉 */
  mastering: boolean;
  /** 点勾选框：打开二次确认，方向按当前勾选态反过来 */
  request: () => void;
  /** 取消确认 */
  cancel: () => void;
  /** 确认变更：挪文件、提交，成功后关窗并让列表重取；返回成功与否 */
  confirm: () => Promise<boolean>;
};

/** 当前打开的那一篇：取正文 / 保存 / 刷新 / 删除 / 标熟共用的状态与动作（见 `hooks/useActiveNote.ts`） */
export type UseActiveNoteResult = {
  /** 当前打开的笔记摘要；null 表示弹窗关闭 */
  active: NoteSummary | null;
  /** 当前这一篇的正文；null 表示还在取（弹窗里显示加载态） */
  content: string | null;
  /** 正文是否正在取：打开、翻篇、刷新都会回到加载态 */
  loading: boolean;
  /** 按列表里的名字打开一篇 */
  open: (name: string) => Promise<void>;
  /** 关闭弹窗并清掉正文 */
  close: () => void;
  /** 保存编辑后的正文，返回值叠加在弹窗的「已保存」提示上 */
  save: (markdown: string) => Promise<{ notice?: string }>;
  /** 重取当前这一篇 */
  refresh: () => Promise<void>;
  /** 删除当前这一篇（两边都删，`mode` 可只删一边），成功后关弹窗并把它从列表里摘掉 */
  remove: (mode?: NoteDeleteMode) => Promise<void>;
  /** 标熟当前这一篇 */
  mastery: UseNoteMasteryResult;
};

/** 分组显示偏好（见 `hooks/useNotesGrouped.ts`） */
export type UseNotesGroupedResult = {
  /** 是否按分类分组展示（已掌握自成一组、固定最后） */
  grouped: boolean;
  /** 开合分组显示 */
  setGrouped: (grouped: boolean) => void;
};

/** 表格单元格 */
export type MarkdownTableCell = {
  /** 稳定 id，编辑期间不随内容变化，用作 React key */
  id: string;
  /** td / th */
  tag: 'td' | 'th';
  /** 单元格上原有的属性串，一般是空串 */
  attrs: string;
  /** 单元格纯文本（实体已解码） */
  text: string;
};

/** 表格行 */
export type MarkdownTableRow = {
  /** 稳定 id */
  id: string;
  /** 本行的单元格 */
  cells: MarkdownTableCell[];
};

/** HTML 表格块 */
export type MarkdownTableBlock = {
  /** 稳定 id */
  id: string;
  /** 块类型 */
  type: 'table';
  /** 与前一块之间保留的空行数，回写时原样还原 */
  gapBefore: number;
  /** `<table` 与 `>` 之间的属性串 */
  attrs: string;
  /** `<colgroup>…</colgroup>` 原文，没有则为空串 */
  colgroup: string;
  /** 表格的行 */
  rows: MarkdownTableRow[];
};

/** 文本块：除表格之外的 Markdown / HTML 片段 */
export type MarkdownTextBlock = {
  /** 稳定 id */
  id: string;
  /** 块类型 */
  type: 'text';
  /** 与前一块之间保留的空行数，回写时原样还原 */
  gapBefore: number;
  /** 该块的源文本 */
  source: string;
};

/** 一篇笔记被切分后的块 */
export type MarkdownBlock = MarkdownTableBlock | MarkdownTextBlock;

/** 全部笔记接口的原始 payload（由 Vite 插件生成，字段类型未知需归一化） */
export type RawNotesPayload = {
  /** 笔记列表 */
  notes: unknown;
  /** 分类清单，可能缺失 */
  categories?: unknown;
};

/** 单篇笔记接口的原始 payload */
export type RawNotePayload = {
  /** 一篇笔记 */
  note: unknown;
};

/** 预览正文的筛选范围：全部内容 / 只看讲解 / 只看习题 / 只看错题 */
export type NoteFilterScope = 'all' | 'explain' | 'exercise' | 'wrong';

/** 预览正文的筛选条件：范围 + 关键词（关键词为空表示不按关键词筛） */
export type NoteFilterCondition = {
  /** 筛选范围 */
  scope: NoteFilterScope;
  /** 关键词；空串表示不按关键词筛 */
  keyword: string;
};

/** 预览筛选 hook 暴露的状态与动作（见 `hooks/useNoteFilter.ts`） */
export type UseNoteFilterResult = {
  /** 当前范围 */
  scope: NoteFilterScope;
  /** 当前关键词 */
  keyword: string;
  /** 是否有条件生效（决定弹窗图标高亮与空结果提示） */
  active: boolean;
  /** 改范围（写回 localStorage） */
  setScope: (scope: NoteFilterScope) => void;
  /** 改关键词（写回 localStorage） */
  setKeyword: (keyword: string) => void;
  /** 清空条件：回到「全部内容 + 无关键词」 */
  reset: () => void;
  /** 预览态取正文：没条件时原样返回，有条件时交给筛选函数 */
  apply: (markdown: string) => string;
};

/**
 * 列表筛选的时间范围：全部时间 / 最近 1 小时 / 最近 1 天 / 最近 1 周 /
 * 最近 1 个月 / 指定某一天。口径都按笔记更新时间算。
 */
export type NotesTimeRange = 'all' | 'hour' | 'day' | 'week' | 'month' | 'date';

/** 列表筛选条件：关键词 + 时间范围 + 指定日期 + 分类 */
export type NotesFilterCondition = {
  /** 关键词；空串表示不按关键词筛，匹配文件名与目标知识点 */
  keyword: string;
  /** 时间范围 */
  range: NotesTimeRange;
  /** 指定日期，`YYYY-MM-DD`；只有 `range === 'date'` 时参与筛选，其余档位保留上次选的那天 */
  date: string;
  /** 分类键；空串表示全部分类 */
  categoryKey: string;
};

/**
 * 页面状态编排 hook 暴露的结果（见 `hooks/useNotesPageState.ts`）：
 * 取数、筛选、视图、排序、翻篇、预览最小化与程序坞联动都收在这里，
 * 页面组件只做数据拼装与排布。
 */
export type UseNotesPageStateResult = {
  /** 全部笔记摘要（未筛选） */
  notes: NoteSummary[];
  /** 记录仓库声明的分类清单 */
  categories: NoteCategory[];
  /** 列表是否正在读取 */
  loading: boolean;
  /** 读取失败的原因；null 表示无错误 */
  error: string | null;
  /** 带 loading 重新读取一次列表 */
  refresh: () => void;
  /** 分类方案：列有哪些、标题、顺序与是否展示，由全部笔记与分类清单一次算好 */
  plan: NoteCategoryPlan;
  /** 筛选后参与展示的笔记 */
  filteredNotes: NoteSummary[];
  /** 看板各列（只含筛选后的笔记） */
  columns: NoteColumn[];
  /** 筛到某一类时看板只留那一列；全部分类时返回全部列 */
  visibleColumns: NoteColumn[];
  /** 表格视图的行（按当前排序排好） */
  rows: NoteRow[];
  /** 分组显示时表格的分段（分类段按清单顺序、已掌握固定最后）；分组关闭时为 null */
  groups: NoteRowGroup[] | null;
  /** 已收起的段键（会话内状态）：收起的段不渲染行，也不参与翻篇 */
  collapsedGroups: ReadonlySet<string>;
  /** 点段头切换这一段展开 / 收起 */
  toggleGroup: (key: string) => void;
  /** 表格行对应的笔记，按屏幕上的行序排列（分组时按分段铺开的顺序） */
  rowNotes: NoteSummary[];
  /** 翻篇与计数的作用域：看板按本列、表格按整表行序 */
  scopeNotes: NoteSummary[];
  /** 预览 header 文件列表用的笔记：表格按行序、看板按可见列逐列铺开 */
  pageNotes: NoteSummary[];
  /** 当前打开的笔记在作用域里的下标；未打开为 -1 */
  activeIndex: number;
  /** 表格当前的排序状态 */
  sort: NotesSort;
  /** 点击表格列标题：同列反转方向，换一列走自然默认 */
  sortBy: (key: NoteSortKey) => void;
  /** 展示形式 hook：看板 / 表格、挂载状态与切换 */
  viewMode: UseNotesViewModeResult;
  /** 分组显示偏好：按分类分组，已掌握固定最后 */
  grouped: UseNotesGroupedResult;
  /** 列表筛选条件与动作（关键词 + 时间范围 + 指定日期 + 分类） */
  notesFilter: UseNotesFilterResult;
  /** 列表筛选弹层是否打开 */
  notesFilterOpen: boolean;
  /** 开合列表筛选弹层 */
  setNotesFilterOpen: (open: boolean) => void;
  /** 当前打开的那一篇：取正文 / 保存 / 刷新 / 删除 */
  activeNote: UseActiveNoteResult;
  /** 正文双链点开的引用层：独立叠在主预览之上，关上层回到当前这一篇 */
  referenceNote: UseActiveNoteResult;
  /** 预览窗是否只是收进了程序坞：保留正文，恢复时同一套操作还能用 */
  previewMinimized: boolean;
  /** 把预览窗收进程序坞（隐藏弹窗，不清正文） */
  minimizePreview: () => void;
  /** 关闭预览并取消「收在程序坞」的隐藏态 */
  closePreview: () => void;
  /** 从列表 / 翻篇打开一篇：已在坞里先接回那一扇，不再开第二扇 */
  openPreview: (name: string) => Promise<void>;
  /** 预览 header 文件列表点选另一篇：与列表点选走同一条路 */
  openFromDocuments: (name: string) => void;
  /** 在当前作用域里循环切上一篇 / 下一篇 */
  step: (delta: number) => void;
  /** 当前在坞里的整篇笔记名集合（按笔记名认，同一篇的 id 有新旧两种拼法）：列表行据此换「加入 / 移除」去向 */
  dockedNoteKeys: ReadonlySet<string>;
  /** 列表行上的「加入 / 移出程序坞」；已在坞里就只摘条目 */
  toggleNoteDock: (name: string, sourceEl: HTMLElement | null) => void;
  /** 预览正文筛选（范围 + 关键词），交给预览弹窗的筛选槽 */
  previewFilter: MarkdownPreviewFilter;
};

/** 列表筛选 hook 暴露的状态与动作（见 `hooks/useNotesFilter.ts`） */
export type UseNotesFilterResult = {
  /** 当前关键词；空串表示不按关键词筛 */
  keyword: string;
  /** 当前时间范围 */
  range: NotesTimeRange;
  /** 当前指定日期 */
  date: string;
  /** 当前分类键，空串表示全部分类 */
  categoryKey: string;
  /** 是否有条件生效（决定 header 筛选图标的高亮与空结果文案） */
  active: boolean;
  /** 改关键词（写回 localStorage） */
  setKeyword: (keyword: string) => void;
  /** 改时间范围（写回 localStorage；切到「指定日期」时补上今天的日期） */
  setRange: (range: NotesTimeRange) => void;
  /** 改指定日期（写回 localStorage） */
  setDate: (date: string) => void;
  /** 改分类（写回 localStorage） */
  setCategoryKey: (key: string) => void;
  /** 清空条件：回到「无关键词 + 全部时间 + 全部分类」 */
  reset: () => void;
  /** 按当前条件过滤笔记摘要：没条件时原样返回 */
  apply: (notes: NoteSummary[]) => NoteSummary[];
};
