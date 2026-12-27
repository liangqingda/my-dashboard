/**
 * Markdown 预览弹窗的类型契约：调用方传什么、编辑器插槽收什么。
 */

import type { ComponentType, MouseEvent } from 'react';

import type { AirdropTarget } from '@/contracts/files';
import type { FreeModalBack, FreeModalDock } from '@/components/modals/FreeModal/types';
import type {
  MarkdownOutlineHeading,
  MarkdownOutlineNode,
} from '@/utils/markdown-outline';
import type { SlideDirection } from '@/utils/motion-slide';

import type { ProseFontScale } from './hooks/useProseFontScale';
import type {
  MarkdownFilterNavigation,
  MarkdownPreviewFilter,
} from './types/filter';

export type MarkdownSave = (markdown: string, original: string) => Promise<{ notice?: string }>;

/**
 * 定制编辑器可选实现的能力：按标题目录的下标把自己那一节滚进视野。
 * 编辑态正文不渲染，目录没法靠 `scrollIntoView` 找标题，只能由编辑器自己定位；
 * 不实现时编辑态点目录没有反应（预览态不受影响）。
 */
export type MarkdownEditorHandle = {
  /**
   * 定位到正文里第 index 个 h1–h4（与标题目录的下标一致）。
   *
   * @param index 标题下标，从 0 开始
   * @returns 是否定位到；找不到时返回 false，弹窗不额外提示
   */
  revealHeading: (index: number) => boolean;
};

/** 定制编辑器收到的入参与出口：正文快照 + 草稿回传 */
export type MarkdownEditorProps = {
  /** 进入编辑时的正文快照 */
  markdown: string;
  /** 编辑过程中的草稿；弹窗保存时取最后一次的值 */
  onChange: (markdown: string) => void;
  /**
   * 可选：编辑器把自己的定位能力交上来，供编辑态的标题目录调用。
   * 每次块变动（内容改了、标题位置变了）都要重新交一份；卸载时交 null。
   * 不实现则编辑态点目录没有反应，预览态不受影响。
   */
  onHandleReady?: (handle: MarkdownEditorHandle | null) => void;
};

/** 正文字号调节的入参：字号状态整包来自 `useProseFontScale`，按钮只管弹层与呈现 */
export type ProseFontControlProps = {
  /** 当前偏移与加减 / 复位动作 */
  scale: ProseFontScale;
  /** 弹层是否打开 */
  opened: boolean;
  /** 弹层开合（点图标、点外部、Esc 都会走到这里） */
  onChange: (opened: boolean) => void;
  /** 触发字号面板的快捷键（如 `A`）：tooltip 末尾追加键位；没有快捷键就不传 */
  shortcut?: string;
  /** 弹层层级：按钮在弹窗 header 里、外面还叠着层次更高的窗口时由调用方抬上去 */
  zIndex?: number;
};

/** header 的就近弹层：同一时刻只开一块 */
export type PreviewPanel = 'filter' | 'font' | 'interaction' | 'list';

/** 预览弹窗的对外 props */
export type MarkdownPreviewModalProps = {
  /** 是否打开预览 */
  opened: boolean;
  /** 标题，通常是文件名 */
  title: string;
  /** Markdown 原文 */
  markdown: string; /**
   * 正文是否还在取。为 true 时正文区显示加载态、不渲染 Markdown，
   * 目录为空，刷新与编辑入口一并收起（没有正文可编辑，也不该把 `markdown` 的空串写成一篇空文档）。
   * 打开、翻篇、刷新都会经过这个状态，调用方按自己的取数时机传。
   */
  loading?: boolean;
  /** 当前位置，如第 3 / 12 篇 */
  position?: { index: number; total: number };
  /**
   * 文档的相对路径（相对它所在记录仓库的根目录，如
   * `notes/errors-back-west-spacing.md`）。
   * 提供后 header 右侧才出现复制图标按钮，点一下把这串路径写进剪贴板；
   * 组件不知道文件落在哪里，路径由调用方给。
   */
  relativePath?: string;
  /**
   * 这一篇所在的层级键链（不含根，与页面地址栏的 `?path=` 同一串）：只用来收进程序坞后
   * 让程序坞页的段头能点进那一层，缺了就只是文件夹段不可点。
   */
  trailKeys?: readonly string[];
  /**
   * 这一篇是本地文件时给的隔空投送目标（文件绝对路径，或记录仓库 + 相对路径）：
   * 传了 header 才出现那颗按钮。非本地来源的正文不传——那一份没有可投送的文件。
   */
  airdrop?: AirdropTarget;
  /** 关闭预览 */
  onClose: () => void;
  /**
   * 收起到程序坞时改走它：调用方只把弹窗隐藏、保留正文状态；
   * 不传则按旧口径走 `onClose`，程序坞窗口只用快照阅读。
   */
  onMinimize?: () => void;
  /**
   * 这一页在 localStorage 里的页面标识（路由，如 `english-review-notes`，见 `@/utils/page-storage`）。
   * 全屏 / 字号 / 目录收起这些阅读偏好按 `<标识>:markdown-preview` 这类命名空间存——
   * 同一个预览弹窗挂在不同页面各记各的，所以标识由页面传，组件不写死。
   */
  storageScope: string;
  /**
   * 是否允许收起到程序坞；默认 true（页面弹窗与程序坞恢复窗都走同一套）。
   * 传 false 时主预览与子区域预览都不出「收起到程序坞」，供正文没有对应坞窗
   * 后备能力的调用方（如文件页的内置 Markdown 预览）使用——宁可没有这颗按钮，
   * 也不让收进去的窗口恢复成一扇读不到正文的空壳。阅读偏好仍按 `storageScope` 记。
   */
  dockable?: boolean;
  /** 上一篇；null 表示没有相邻文档 */
  onPrevious?: (() => void) | null;
  /** 下一篇；null 表示没有相邻文档 */
  onNext?: (() => void) | null;
  /**
   * header 刷新：调用方重新取一次最新正文并回灌 markdown。
   * 返回 Promise 时按钮显示 loading 直到结束；不提供则不显示刷新按钮。
   */
  onRefresh?: (() => Promise<void> | void) | null;
  /** 保存编辑后的 Markdown；提供后 header 才会出现「编辑」图标按钮 */
  onSave?: MarkdownSave;
  /**
   * 这一类 Markdown 的定制编辑器。不传则点「编辑」只给出定制提示——
   * 通用组件不假设任何文档结构，编辑逻辑归调用方（见 personalize-edit-markdown）。
   */
  Editor?: ComponentType<MarkdownEditorProps>;
  /**
   * 预览态的内容筛选（关键词、只看某一类小节…）。不传就不出现筛选按钮。
   * 筛选只作用在「读」：编辑态与保存永远用未筛选的原文，避免把筛过的正文写回文件。
   */
  filter?: MarkdownPreviewFilter;
  /**
   * 子区域预览 header 里的那个勾选框（如「只看错题」）。不传就没有这个勾选框。
   * 它只管主预览点开的子区域预览；勾不勾同样只作用于「读」，与 `filter` 一样不写回正文。
   */
  sectionFocus?: MarkdownPreviewSectionFocus;
  /**
   * 删除这篇文档。不传就没有删除按钮——删什么、删完怎么刷新都由调用方决定，
   * 弹窗只负责「点一下先问一遍」这一层。
   */
  remove?: MarkdownPreviewRemove;
  /**
   * 「归档」勾选框（如把一篇笔记归档到归档目录）。不传就没有这个勾选框——
   * 弹窗不知道这篇该归到哪去，只画勾选框、把点击交给调用方去问一遍。
   */
  mastered?: MarkdownPreviewMastered;
  /**
   * 打开这篇的那个页面本来有的那几篇 Markdown。不传就没有列表按钮——组件不扫盘、
   * 不知道文件落在哪里，条目、顺序与换篇动作都由调用方给。
   */
  documents?: MarkdownPreviewDocuments;
  /**
   * 正文双链（`[[id|原文]]`）：点指向另一篇笔记的内链时打开它对应的那篇。
   * 弹窗不认识笔记记录集，解析与打开都归调用方；不传则双链不挂点击行为。
   */
  noteLink?: MarkdownPreviewNoteLink;
  /**
   * 引用层交给程序坞窗口渲染：这扇页面弹窗收在坞里（页面自己不再渲染引用层）时，
   * 点正文双链仍在坞窗上叠一层可返回的引用层；只由主层传，引用层不传。
   */
  reference?: MarkdownPreviewDockReference;
  /**
   * header 最左的「返回上一层」：叠在另一扇预览弹窗之上的那一层（如正文双链点开的引用笔记）
   * 传，动作与行尾 X 同一口径——只收掉这一层，底下那一篇还留着。
   */
  back?: FreeModalBack;
  /**
   * 本窗叠在别的预览弹窗之上、且永远在最上面：开着期间底下那扇的 Esc / 空格 / 快捷键与焦点陷阱
   * 自动让位（与二次确认层同一套判据），一次按键只关最上面那层。引用笔记叠层传 true。
   */
  topLayer?: boolean;
  /**
   * 本窗的全局层级：默认走组件库的弹窗档。叠在程序坞窗口上、必须压过它时由调用方显式抬高
   * （坞窗里画的引用层传 `DOCK_NESTED_MODAL_Z_INDEX`，与坞窗内二层弹窗同一档）。
   */
  zIndex?: number;
  /**
   * 这一窗是谁：页面打开的（默认）收起时要关掉页面状态；
   * 程序坞自己恢复出来的窗口传 `dock`，再收起只是回到图标、不关掉条目。
   */
  dockOrigin?: 'page' | 'dock';
  /** 程序坞窗口根节点 id：恢复窗传收坞条目 id，窗内换篇不换根节点，收坞动画按它认框体 */
  dockId?: string;
  /** 正文就位上报：程序坞窗据此推迟开窗几何动画；页面弹窗不接，不传即可 */
};

/**
 * 删除这篇文档：二次确认的说明与真正删除的动作都由调用方给。
 *
 * 组件不知道文档落在哪里，也不知道删一篇会牵连哪些东西（学习记录、提交、推送），
 * 所以只收人话：确认层里说什么、左下角列哪几个「这次删什么」的勾选项，
 * 以及用户点「删除」之后做什么。
 */
export type MarkdownPreviewRemove = {
  /**
   * 二次确认里的说明：删掉会发生什么。
   * 传函数时按当前勾中的 key 现算——勾选项一变，说明块跟着变。
   */
  description: string | ((checkedKeys: readonly string[]) => string);
  /**
   * 可选：说明块下方的勾选项（紧凑一行，hover 出 tooltip）。没有可选的就不传，
   * 也不出勾选这一块，`confirm` 收到的就是空数组。
   */
  choices?: readonly MarkdownPreviewRemoveChoice[];
  /** 用户确认后执行；参数是勾中的 choice key（没勾任何一项时按钮不可点） */
  confirm: (checkedKeys: readonly string[]) => Promise<void>;
};

/**
 * 删除确认层的一个勾选项：勾上就代表「这次删它」。
 *
 * 组件不解释这个 key「意味着什么」——文案与勾选后的动作都由调用方给，
 * 它只负责画 checkbox（只有 `label` 一个词，细节挂在 hover 的 tooltip 上）
 * 与把勾中的 key 集合带进 `confirm`。
 */
export type MarkdownPreviewRemoveChoice = {
  /** 稳定标识，随 `confirm` 回给调用方（如 `markdown` / `record`） */
  key: string;
  /** 主提示（就一个词，如「Markdown」「Record」） */
  label: string;
  /** hover 时用 tooltip 补一句这一项指的是什么；不传就不出 tooltip */
  hint?: string;
  /** 初始是否勾选；默认不勾，每次打开确认层都回到这里 */
  defaultChecked?: boolean;
};

/**
 * 预览 header 上的「归档」勾选框：把这一篇归进调用方的「归档」那一档。
 *
 * 组件不知道归档到哪、也不知道归了之后列表怎么变：勾选态与确认层的开关都由调用方给，
 * 点一下只回一个 `onRequest`，确认层里的「确定」才回 `onConfirm`。
 *
 * 确认层画在弹窗自己身上（而不是调用方外层再挂一个），这样同一篇笔记从页面弹窗、
 * 从程序坞窗口打开都是同一份交互，不必各写一遍。
 */
export type MarkdownPreviewMastered = {
  /** 是否已经归档：勾上就表示这一篇已经在归档里 */
  checked: boolean;
  /** 不可点（已归档 / 正在提交） */
  disabled?: boolean;
  /** hover 时补一句「归档意味着什么」 */
  hint?: string;
  /** 点勾选框：只开确认层，不直接动手 */
  onRequest: () => void;
  /** 二次确认层是否打开 */
  confirming: boolean;
  /** 正在提交：确认按钮 loading，期间关不掉 */
  mastering?: boolean;
  /** 关掉确认层 */
  onCancel: () => void;
  /** 确认归档：真正的动作在调用方手里 */
  onConfirm: () => void;
  /** 确认层文案：归档到哪、为什么不可撤销，只有调用方知道 */
  dialog: {
    confirmLabel: string;
    description: string;
    title: string;
  };
};

/**
 * Markdown 文件列表里的一条：显示名与稳定标识。
 *
 * `id` 随 `onSelect` 回给调用方（文件页是绝对路径，笔记页是相对笔记目录的路径）；
 * 显示名只放文件名，与标题栏最后一段对得上。
 */
export type MarkdownPreviewDocumentItem = {
  /** 条目唯一标识 */
  id: string;
  /** 显示名（文件名），放不下时中间省略 */
  name: string;
};

/**
 * 正文内链（`[[id|原文]]` 双链、索引里的 `[标题](study/…/xxx.md)` 相对链接）：点击内链打开指向的那篇笔记。
 *
 * 弹窗只把链接目标交回调用方：记录集在哪个仓库、按什么字段命中（双链按记录 id，
 * 学习笔记按文件路径）、命中后怎么打开，都由调用方决定；未命中时调用方自行降级（不动作或提示）。
 */
export type MarkdownPreviewNoteLink = {
  /** 点内链：target 是双链记录 id 或学习笔记相对路径，页面解析并打开 */
  onOpen: (target: string) => void;
};

/**
 * 引用层交给程序坞窗口渲染的那一份（页面弹窗收在坞里时用）。
 *
 * 页面弹窗收起只是隐藏、状态留着（见 `onMinimize`）：这时点正文双链，引用层若仍由
 * 页面自己画，它会开在铺满的坞窗**后面**——用户看到的就是「点了没反应」。
 * 所以页面把这一层的内容与返回动作登记给坞窗，由坞窗叠在自己身上画；
 * 页面那扇弹窗不再渲染同一层（同一时刻同一层只画一次）。
 */
export type MarkdownPreviewDockReference = {
  /** 引用层的正文 */
  markdown: string | null;
  /** 正文是否还在取 */
  loading: boolean;
  /** 引用层的标题（被引那一篇） */
  title: string;
  /** 引用层的相对路径：header 复制用 */
  relativePath?: string;
  /** 返回上一层：只收掉引用层，底下那一篇还留着 */
  back: FreeModalBack;
  /** 引用层里继续点双链：解析后压到引用层栈上 */
  noteLink?: MarkdownPreviewNoteLink;
  /** 重取引用层正文 */
  onRefresh?: (() => Promise<void> | void) | null;
  /** 引用层读哪一套阅读偏好 */
  storageScope: string;
  /** 引用层的筛选槽：与页面那一层同一份（如英语笔记的范围 + 关键词） */
  filter?: MarkdownPreviewFilter;
};

/**
 * 打开这篇的那个页面本来有的那几篇 Markdown：header 的列表图标按钮 + 就近弹层。
 *
 * 组件不扫盘、不拼目录：列哪几篇、什么顺序、点过去之后怎么办都由调用方给
 * （笔记页是页面当前视图的笔记，文件页是当前目录的 Markdown）。它只提供
 * 「翻篇之外的第三条换篇入口」这一层。
 */
export type MarkdownPreviewDocuments = {
  /** 页面里的这几篇，顺序即弹层顺序（通常就是翻篇顺序） */
  items: readonly MarkdownPreviewDocumentItem[];
  /** 当前这一篇的 id（对应 `items` 里的 id），用来高亮 */
  activeId: string;
  /** 点了另一篇：换篇（取正文、更新计数）归调用方，收起弹层由组件做 */
  onSelect: (id: string) => void;
};

/** 删除请求的入参：只认调用方给的那一份删除能力 */
export type RemoveRequestOptions = {
  /** 调用方提供的删除能力；不提供时按钮根本不渲染 */
  remove?: MarkdownPreviewRemove;
};

/** 删除确认层的入参 */
export type DeleteConfirmProps = {
  /** 是否打开 */
  opened: boolean;
  /** 文档标题：确认层标题里点名删的是哪一篇 */
  title: string;
  /** 删掉会发生什么，由调用方给（函数形式按当前勾选现算） */
  description: string | ((checkedKeys: readonly string[]) => string);
  /** 说明块下方的勾选项；不传就只有说明块与两个出口 */
  choices?: readonly MarkdownPreviewRemoveChoice[];
  /** 当前勾中的 key（状态由弹窗持有，每次打开确认层回到各自的默认值） */
  checkedKeys: readonly string[];
  /** 勾选集合变化 */
  onCheckedKeysChange: (keys: string[]) => void;
  /** 是否正在删：按钮显示 loading，取消、勾选与 Esc 暂时不可用 */
  loading: boolean;
  /** 取消删除 */
  onCancel: () => void;
  /** 确认删除 */
  onConfirm: () => void;
};

/**
 * 同文档锚点的点击行为：`jump` 在当前正文里滚过去，
 * `modal` 把锚点指向的那一节内容单独开窗预览。
 */
export type AnchorLinkBehavior = 'jump' | 'modal';

/**
 * 子区域预览的前后切换口径：`all` 按锚点顺序切换全文所有锚点指向的区块，
 * `section` 只切换「同一处目录里的那几个锚点」指向的区块（计数就是这一处的锚点数）。
 * 例：`## 讲解` 里列了两轮复习的锚点，选 `section` 时计数只有 2，只能在这两个里切换。
 */
export type AnchorNavScope = 'all' | 'section';

/**
 * 折叠块子预览的前后切换口径。三档都按收集到的折叠块算：
 * - `all` 按正文顺序切换全文所有折叠块；
 * - `kind` 只切换**标题主干相同**的折叠块（去掉副标题与末尾序号再比），跨小节也认，
 *   例：不同小节里各有「场景对话原文」时它们互为同类；
 * - `section` 只切换「同一个标题小节下的那几个」折叠块，计数就是这一小节的块数，
 *   例：`## 看一套…场景对话` 下两个「场景对话原文」。
 */
export type DetailsNavScope = 'all' | 'kind' | 'section';

/**
 * 折叠块（`<details>`）里那段内容的点击行为：`expand` 在正文里直接展开，
 * `modal` 叠一层弹窗单独读（正文里的折叠块保持收着）。
 */
export type DetailsBlockBehavior = 'expand' | 'modal';

/**
 * 子区域预览渲染的一段内容：它不讲「这段内容打哪来」——
 * 同文档锚点指向的一节与折叠块（`<details>`）里的正文都套在这个形状上，
 * 弹窗只负责把这一段读出来，翻页范围由调用方算好传进来。
 */
export type MarkdownPreviewSection = {
  /** 稳定标识：换块、记住「面板属于哪一块」都按它 */
  key: string;
  /** 区块标题（含行内标记已被剥掉）；没有标题时为空串，header 退回显示 `key` */
  title: string;
  /** 区块所处的上级标题（如「2026-11-15 12:05 · 复习」）；没有上级时为空串 */
  parentTitle: string;
  /** 区块源文本，直接交给渲染器 */
  markdown: string;
  /** 区块内的标题目录，给子区域预览弹窗的 sidebar 用 */
  headings: MarkdownOutlineHeading[];
};

/**
 * 同文档锚点指向的一个内容区块：某一节标题下的全部内容。
 *
 * 子区域预览弹窗一次只看一块；「跳到 h2 就展示整个 h2 小节（含 h3）」这条
 * 边界由 `collectAnchorBlocks` 算好，组件只负责渲染。
 */
export type MarkdownAnchorBlock = MarkdownPreviewSection & {
  /** 锚点 id（链接里 `#` 之后的片段，不含 `#`）；同一节被多个锚点指向时取第一条 */
  anchor: string;
  /** 标题层级 1–4；区块边界按它算（到下一个同级或更高级标题为止），没有标题时为 0 */
  level: number;
  /**
   * 指向这一块的锚点所在的上级标题行号（-1 表示在第一个标题之前）。
   * 同值就是「同一处目录里的锚点」，`section` 口径按它分组，前后切换不出这一组。
   */
  linkGroup: number;
  /** 区块首行在整篇里的行号：按它排正文顺序 */
  startLine: number;
};

/**
 * 折叠块（`<details><summary>…</summary>…</details>`）里的一段内容。
 *
 * 与锚点区块同一副形状（`MarkdownPreviewSection`），所以共用同一层子区域预览：
 * header 只显示 summary 那句话，正文是 summary 之下、`</details>` 之前的全部内容
 * （里面再套的折叠块原样留着，在子预览里按浏览器默认行为展开）。
 */
export type MarkdownDetailBlock = MarkdownPreviewSection & {
  /**
   * 这一块所属小节的标题行号（-1 表示在第一个标题之前）：
   * 折叠块就是「它上面最近的那个 h1–h4」，同值即同一个分组，`section` 口径按它分组。
   */
  groupLine: number;
  /**
   * summary 的标题主干（如「场景对话原文 1 · 早高峰的闸机口」→「场景对话原文」）：
   * 同值就是「同类折叠块」，`kind` 口径按它分组。
   */
  titleKey: string;
};

/**
 * 「文档内交互方式」图标按钮的入参：同文档锚点一组、折叠块一组。
 * 按钮常驻；面板分组按正文内容渲染，文档里只有其中一类时另一组不渲染，
 * 两类都没有时面板给一句空态提示。
 */
export type InteractionControlProps = {
  /** 同文档锚点的点击行为 */
  anchorBehavior: AnchorLinkBehavior;
  /** 子区域预览的前后切换口径 */
  anchorScope: AnchorNavScope;
  /** 折叠块里那段内容的点击行为 */
  detailsBehavior: DetailsBlockBehavior;
  /** 折叠块子预览的前后切换口径 */
  detailsScope: DetailsNavScope;
  /** 文档里有没有同文档锚点 */
  hasAnchorLinks: boolean;
  /** 文档里有没有折叠块 */
  hasDetailBlocks: boolean;
  /** 弹层是否打开 */
  opened: boolean;
  /** 弹层开合（点图标、点外部、Esc 都会走到这里） */
  onChange: (opened: boolean) => void;
  /** 选中的新锚点行为；写存储归调用方 */
  onAnchorBehaviorChange: (behavior: AnchorLinkBehavior) => void;
  /** 选中的新切换口径；写存储归调用方 */
  onAnchorScopeChange: (scope: AnchorNavScope) => void;
  /** 选中的新折叠块行为；写存储归调用方 */
  onDetailsBehaviorChange: (behavior: DetailsBlockBehavior) => void;
  /** 选中的新折叠块切换口径；写存储归调用方 */
  onDetailsScopeChange: (scope: DetailsNavScope) => void;
  /** 弹层层级：按钮在弹窗 header 里、外面还叠着层次更高的窗口时由调用方抬上去 */
  zIndex?: number;
};

/**
 * 子区域预览的「聚焦」勾选框：header 里一个勾选框 + 一套裁剪口径。
 *
 * 弹窗不知道「这一段里哪些内容算错题 / 习题」这类文档语义，只负责画那个勾选框、勾上时把这一段
 * 正文按 `apply` 裁一遍；勾不勾都只作用于「读」——没有编辑，也就不会把裁过的正文写回文件。
 */
export type MarkdownPreviewSectionFocus = {
  /** 勾选框文案（一个词，如「只看错题」） */
  label: string;
  /** hover 时补一句它管什么；不传就不挂 tooltip */
  hint?: string;
  /**
   * 这一段要不要出这个勾选框：不给就每段都出。
   * 勾了没意义的那类段落（如这一段里根本没有可筛的题目）不该露一个勾了也不变化的开关。
   */
  available?: (section: MarkdownPreviewSection) => boolean;
  /** 勾上后把这一段正文裁成要显示的部分；返回空串表示这一段没有符合条件的内容 */
  apply: (markdown: string) => string;
  /** 这一段被筛空时正文区的那句提示，默认「这一段没有符合当前筛选条件的内容。」 */
  emptyHint?: string;
};

/**
 * 子区域预览的入口：同文档锚点指向的一节 / 折叠块里的正文。
 * 两种入口共用同一个组件，但各自记住自己的全屏、字号与目录收起；
 * 从程序坞恢复窗打开时全屏改走坞窗会话（不写存储），字号与目录收起照旧各记一套。
 */
export type SectionPreviewVariant = 'anchor' | 'details';

/** 子区域预览的装配入参：这一段内容与「能切到哪几段」都由调用方算好 */
export type SectionPreviewProps = {
  /** 这次是从哪个入口打开的：决定阅读偏好存进哪一套 */
  variant: SectionPreviewVariant;
  /** 页面标识（路由）：这一层的偏好存在 `<标识>:anchor-section-preview` 这类命名空间里 */
  storageScope: string;
  /**
   * 阅读位置的记忆域：`markdown-section:<页面标识>:<笔记名>`，同一篇的各区块共用这一层前缀。
   * 位置按「记忆域 + 区块 key」记，页面弹窗与程序坞恢复窗共用；存在 localStorage，
   * 跨刷新沿用（一天没更新即失效）。
   */
  memoryScope: string;
  /** 可切换的全部区块（锚点区块 / 折叠块），按正文顺序 */
  sections: readonly MarkdownPreviewSection[];
  /** 当前打开第几段；null 表示关着 */
  index: number | null;
  /**
   * 这一次能前后切换到的下标，按 `sections` 的顺序；只算得出一段时就放当前这一个。
   * 锚点区块按「同一处目录 / 全文」算，折叠块按「同一小节 / 全文」算——
   * 「哪些算一组」是文档语义，归调用方，组件不猜。
   */
  peers: readonly number[];
  /** 上一个按钮的文案，默认「上一个区块」 */
  previousLabel?: string;
  /** 下一个按钮的文案，默认「下一个区块」 */
  nextLabel?: string;
  /**
   * 返回按钮的 tooltip 补充（`label` 仍是「返回整篇预览」）：坞里那颗要顺手说清
   * 「坞里没有就收进一条」，不靠事后弹通知解释。
   */
  backHint?: string;
  /**
   * 「返回整篇预览」点下去做什么：不给就收掉这一层（与行尾 X 同一口径）。
   * 页面里那两层靠默认；程序坞里的子区块窗恒传——坞里有同一篇的整篇预览就切过去，
   * 没有就现收一条整篇再切过去（见 `MarkdownSectionWindow`）。
   */
  onBack?: () => void;
  /** 关闭子预览 */
  onClose: () => void;
  /** 换到第 index 段 */
  onIndexChange: (index: number) => void;
  /** 正文双链内链：点 `[[id|原文]]` 打开指向的那篇；不传则子预览里双链不挂点击行为 */
  onOpenNote?: (target: string) => void;
  /**
   * 这一篇所在分类 / 文件夹里的那几篇：传了才出现固定操作组里的列表图标按钮。
   * 与主预览同一份 `documents`，子预览只是叠在主预览之上的一层，换篇仍落到底层那篇。
   * 不传或 `items` 为空时按钮不出现。
   */
  documents?: MarkdownPreviewDocuments;
  /**
   * header 的刷新按钮：这一段是整篇里的一块，刷的只能是**它所属的那篇笔记**——
   * 调用方重取整篇正文并回灌，这一段按区块 key 找回自己（区块没了就收起这一层）。
   * 返回 Promise 时按钮显示 loading；不提供则不出现刷新按钮。
   */
  onRefresh?: (() => Promise<void> | void) | null;
  /**
   * 程序坞描述：给了它 header 才出现收坞按钮；不传则这一层不可收起。
   * 快照与稳定 id 由调用方按当前区块派生。
   */
  dock?: FreeModalDock;
  /**
   * header 里的那个勾选框（如「只看错题」）：勾选态按入口各记一套，裁剪口径由调用方给。
   * 不传就没有这个勾选框。
   */
  sectionFocus?: MarkdownPreviewSectionFocus;
  /** 这一窗是谁：页面弹窗（默认）收起时要关掉页面状态；程序坞恢复窗再收起只回坞 */
  dockOrigin?: 'page' | 'dock';
  /** 程序坞窗口根节点 id：恢复窗传收坞条目 id，窗内换段不换根节点 */
  dockId?: string;
  /**
   * 层级：父窗是程序坞恢复窗时由调用方抬到二层弹窗档，压过所属坞窗；
   * 不传走组件库弹窗档（页面弹窗之间按挂载顺序叠放）。
   */
  zIndex?: number;
};

/**
 * 正文工作区的入参：目录 + 阅读 / 编辑区。
 *
 * 正文的渲染、筛选、目录与标题定位都由工作区自己算——它们只服务于「看这一篇」，
 * 弹窗不必知道中间过程；弹窗只给原文、筛选口径和阅读偏好。
 */
export type PreviewWorkspaceProps = {
  /** 要渲染的 Markdown：预览草稿时是草稿，其余时候是正文 */
  markdown: string;
  /** 正文是否还在取 */
  loading: boolean;
  /** 弹窗是否打开（没开就不跟踪滚动、也不复位） */
  opened: boolean;
  /**
   * 这一篇的记忆键：正文阅读位置按它记，页面窗与程序坞恢复窗共用一份。
   * 由弹窗给程序坞描述符的那条 id 派生；存在 localStorage（一天没更新即失效），不进程序坞快照。
   */
  scrollMemoryKey: string;
  /** 这一篇的换块键：与 `scrollMemoryKey` 同源，换一篇时正文按滑动换过去 */
  switchKey: string;
  /** 这一趟换篇的方向：由翻篇的那一下明说，舞台不再按序号猜 */
  switchDirection: SlideDirection;
  /** 引用层换块：旧块原地淡出、新块原地淡入，不走左右滑动 */
  fade?: boolean;
  /** 全屏预览：目录全展开、正文放大 */
  fullscreen: boolean;
  /** 这层预览的偏好命名空间：目录收起状态存在里面 */
  storageKey: string;
  /** 这一窗是不是点程序坞图标打开的坞窗：续读作用范围限程序坞时，页面弹窗不读也不记阅读位置 */
  dockWindow: boolean;
  /** 关键词匹配导航就绪后回传给弹窗层；卸载 / 无导航时回传 null */
  onHighlightNavigation?: (navigation: MarkdownFilterNavigation | null) => void;
  /** 正文字号的用户偏移（px） */
  fontOffset: number;
  /** 预览态的内容筛选；不传或编辑态就不筛 */
  filter?: MarkdownPreviewFilter;
  /** 编辑态状态机：决定编辑区出不出、草稿预览时是否只隐藏 */
  editing: NoteEditingState;
  /** 这一类文档的定制编辑器；不传就没有编辑区 */
  Editor?: ComponentType<MarkdownEditorProps>;
  /** 正文里的点击（同文档锚点在弹窗这一层接管） */
  onBodyClick: (event: MouseEvent<HTMLElement>) => void;
  /**
   * 主正文节点挂载 / 卸载时回传：弹窗这一层把它交给折叠块行为 hook，
   * 切档收折时直接对这一个节点操作，不走全局 `document.querySelector`（主正文与子预览共用 `.prose` 类）。
   */
  onBodyElementChange?: (element: HTMLElement | null) => void;
};

/** header 操作组的入参：编辑 / 预览 / 保存 / 放弃改动与状态提示所需的状态 */
export type PreviewHeaderActionsProps = {
  /** 是否处于编辑态 */
  editing: boolean;
  /** 编辑态下是否正在预览草稿（只留「返回编辑」「保存」） */
  previewing: boolean;
  /** 是否正在保存 */
  saving: boolean;
  /** 保存失败的原因 */
  saveError: string | null;
  /** 「已保存」提示的时刻 */
  savedAt: string | null;
  /** 「已保存」后追加的说明 */
  saveNotice: string | null;
  /** 是否在等用户确认放弃改动（退出编辑前） */
  askDiscard: boolean;
  /** 调用方是否提供了编辑能力 */
  canEdit: boolean;
  /** 进入编辑态 */
  onStartEdit: () => void;
  /** 退出编辑态（不写回）；有未保存改动时弹窗先转入确认，不会直接丢草稿 */
  onCancelEdit: () => void;
  /** 编辑态下预览草稿的渲染效果 */
  onStartPreview: () => void;
  /** 草稿预览态下返回编辑器 */
  onStopPreview: () => void;
  /** 保存草稿 */
  onSaveEdit: () => void;
  /** 确认放弃改动并退出编辑 */
  onDiscard: () => void;
  /** 取消放弃，继续编辑 */
  onKeepEditing: () => void;
};

/** 标题目录收起后的图标轨：一列图标块，点一下跳到那一节标题 */
export type OutlineNavRailProps = {
  /** 目录树（顶层节点）：轨里只列这一层，子标题不进轨 */
  nodes: MarkdownOutlineNode[];
  /** 当前小节是第几条标题（-1 表示还判不出） */
  activeIndex: number;
  /** 目录列是否已收起：收起才显形；展开时藏起来但常驻挂载，宽度动画期间不重排 */
  collapsed: boolean;
  /** 编辑态下禁用跳转 */
  disabled: boolean;
  /** 点击某一条标题；参数是标题在正文里的下标 */
  onSelect: (index: number) => void;
};

/** 标题目录 sidebar 的入参 */
export type OutlineNavProps = {
  /** 文档内标题列表：传的就是屏上正文的那一份（筛选时按筛后正文算，目录与内容一致） */
  headings: MarkdownOutlineHeading[];
  /**
   * 标题很少（≤1 条）时也保留这一列。筛选生效时正文可能只剩一节，
   * 但左栏该留着交代「现在看的是哪一块」，不该跟着整列消失
   */
  forceVisible?: boolean;
  /** 当前小节是第几条标题（-1 表示还判不出）；用来高亮并展开所在分支 */
  activeIndex: number;
  /** 编辑态下置灰不可点 */
  disabled: boolean;
  /** 全屏预览：目录列宽放宽；普通尺寸与全屏目录都默认整棵树全部展开 */
  fullscreen: boolean;
  /** 点击第几条标题 */
  onSelect: (index: number) => void;
  /** 这层预览的偏好命名空间：目录收起状态各层各记一份 */
  storageKey: string;
};

/** 标题导航某一层的入参：渲染这一层的节点，展开时递归渲染下一层 */
export type OutlineNavListProps = {
  /** 这一层的节点 */
  nodes: MarkdownOutlineNode[];
  /** 当前小节是第几条标题（-1 表示还判不出） */
  activeIndex: number;
  /** 编辑态下禁用 */
  disabled: boolean;
  /** 已展开的节点 key 集合 */
  expanded: ReadonlySet<string>;
  /**
   * 当前小节的 key 连它的整条祖先链（含自己）。
   * 祖先被用户收起时子项不可见，靠这份集合把那个收起的祖先点亮，否则看不出当前落在哪一节。
   */
  activeKeys: ReadonlySet<string>;
  /** 点标题文字跳转；参数是标题在正文里的下标 */
  onSelect: (index: number) => void;
  /** 点标题右侧那一段热区时展开 / 收起某个节点的子标题 */
  onToggle: (key: string) => void;
  /** 缩进深度，顶层为 1；每深一层多一段缩进和一条左侧引导线 */
  depth?: number;
  /** 顶层那一层额外带滚动样式；嵌套层不传 */
  className?: string;
};

/** 标题导航单条的入参 */
export type OutlineNavItemProps = {
  /** 是否就是当前所在的这一节 */
  active: boolean;
  /** 编辑态下禁用跳转 */
  disabled: boolean;
  /** 有子标题：标题右侧显示折叠图标，并把标题之后直到行尾的整段作为展开 / 收起热区 */
  hasChildren: boolean;
  /** 子标题当前是否展开 */
  expanded: boolean;
  /** 标题层级 1–4，决定字号 / 字重 / 颜色（缩进由 List 的引导线表示） */
  level: MarkdownOutlineHeading['level'];
  /** 点击标题文字跳转正文（有子标题的条目也照样跳，不展开） */
  onSelect: () => void;
  /**
   * 按下标跳转：tip 里的子标题行点哪一行跳到哪一节。
   * 不能复用 `onSelect`——那个已经把下标闭在「本条」上，子行会全跳到父级那一节。
   */
  onSelectIndex: (index: number) => void;
  /** 有子标题时点标题右侧热区：展开 / 收起子标题 */
  onToggle: () => void;
  /** 标题纯文本；被省略号截断时用 tip 展示完整内容 */
  text: string;
  /** 直接子标题：hover 进 tip 里列成清单；不传则只展示标题原文 */
  subtitleNodes?: MarkdownOutlineNode[];
};

/** 编辑态状态机的入参 */
export type NoteEditingOptions = {
  /**
   * 当前文档的身份（用标题）：保存状态提示带着它存，
   * 换一篇后标题对不上就自动失效，不用靠「换篇重挂弹窗」去清。
   */
  documentTitle: string;
  /** 当前正文；用来判断草稿是否有改动 */
  markdown: string;
  /** 是否提供了定制编辑器 */
  hasEditor: boolean;
  /** 保存落盘，由调用方实现 */
  onSave?: MarkdownSave;
};

/** 保存状态提示：都记着所属文档，换篇后自动失效 */
export type SaveHintState = {
  /** 这份提示所属的文档（标题）；与当前标题不一致就当作没有提示 */
  document: string;
  /** 「已保存」提示的时刻，如 20:54 */
  savedAt: string | null;
  /** 「已保存」后追加的说明，如自动提交失败原因 */
  notice: string | null;
  /** 保存失败的原因 */
  error: string | null;
};

/** 编辑态状态机暴露的状态与操作 */
export type NoteEditingState = {
  /** 是否处于编辑态 */
  editing: boolean;
  /** 编辑态下是否正在预览草稿；false 时显示编辑器 */
  previewing: boolean;
  /** 草稿与正文不一致 */
  dirty: boolean;
  /** 草稿；null 表示没在编辑 */
  draft: string | null;
  /** 是否正在保存 */
  saving: boolean;
  /** 保存失败的原因 */
  saveError: string | null;
  /** 「已保存」提示的时刻，如 20:54 */
  savedAt: string | null;
  /** 提示后追加的说明，如自动提交失败原因 */
  saveNotice: string | null;
  /** 退出编辑前是否在等用户确认放弃改动 */
  askDiscard: boolean;
  /** 编辑器回传草稿 */
  setDraft: (markdown: string) => void;
  /** 进入编辑态 */
  startEditing: () => void;
  /** 退出编辑态（不写回） */
  stopEditing: () => void;
  /** 预览草稿的渲染效果（编辑态内，不丢草稿） */
  startPreview: () => void;
  /** 从草稿预览态回到编辑态 */
  stopPreview: () => void;
  /** 保存草稿 */
  save: () => Promise<void>;
  /** 退出编辑入口：有未保存改动时先在 header 里确认 */
  requestExitEditing: () => void;
  /** 确认放弃改动并退出编辑（弹窗仍开着） */
  discardAndExitEditing: () => void;
  /** 取消放弃，继续编辑 */
  keepEditing: () => void;
};

/** 关闭请求的入参：决定「照常关」还是「拦下来并提示」 */
export type CloseRequestOptions = {
  /** 是否正在编辑（含草稿预览）：这时弹窗不许关，只提示 */
  blocking: boolean;
  /** 是否停在草稿预览：两种状态的出口不同，提示文案也不同 */
  previewing: boolean;
  /** 允许关闭时真正关掉弹窗（含退出全屏） */
  onClose: () => void;
};

/** 滚动定位当前小节的入参 */
export type ActiveHeadingOptions = {
  /** 正文区（同时也是滚动容器）的节点；还没挂上时为 null，挂上后 effect 会自动重建监听 */
  container: HTMLElement | null;
  /** 是否启用（弹窗打开且不在编辑态） */
  enabled: boolean;
  /** 文档内标题列表：数量决定扫几个节点，引用变化表示换了一篇文档，需要重判 */
  headings: MarkdownOutlineHeading[];
};

/** header 操作快捷键的入参：a 字号 / s 筛选 / c 复制 / r 刷新 / f 全屏，各动作有能力才响应 */
export type HeaderActionShortcutOptions = {
  /** 是否启用（预览态，编辑态与其它浮层都没占着键盘） */
  enabled: boolean;
  /** 开合字号面板；不传表示没有字号调节能力 */
  onToggleFont?: (() => void) | null;
  /** 开合筛选面板；不传表示没有筛选能力 */
  onToggleFilter?: (() => void) | null;
  /** 刷新正文；不传表示没有刷新能力 */
  onRefresh?: (() => void) | null;
};

/** 页面登记给程序坞窗口的一整套 Markdown 预览能力（快照只是兜底） */
export type MarkdownDockActions = {
  /** 页面这一侧是否还挂载：为 false 时窗口改用自己读写的后备能力 */
  live?: boolean;
  /** 正文最新内容 */
  markdown: string;
  /** 正文是否还在取 */
  loading?: boolean;
  /** 当前翻篇位置 */
  position?: { index: number; total: number };
  /** 相对路径 */
  relativePath?: string;
  /** 关闭页面弹窗 */
  onClose: () => void;
  /** 上一篇 / 下一篇 */
  onPrevious?: (() => void) | null;
  onNext?: (() => void) | null;
  /** 重取正文 */
  onRefresh?: (() => Promise<void> | void) | null;
  /** 保存编辑 */
  onSave?: MarkdownSave;
  /** 这一类文档的编辑器 */
  Editor?: ComponentType<MarkdownEditorProps>;
  /** 预览态筛选 */
  filter?: MarkdownPreviewFilter;
  /** 删除能力 */
  remove?: MarkdownPreviewRemove;
  /** 归档能力：坞窗照页面那一份勾选态与确认层走，不自己另存 */
  mastered?: MarkdownPreviewMastered;
  /** Markdown 文件列表（页面这几篇） */
  documents?: MarkdownPreviewDocuments;
  /** 正文双链内链：点 `[[id|原文]]` 打开指向的那篇笔记 */
  noteLink?: MarkdownPreviewNoteLink;
  /** 引用层：页面收在坞里时点双链叠出来的那一层，由坞窗自己画 */
  reference?: MarkdownPreviewDockReference;
  /** 页面偏好命名空间 */
  storageScope: string;
  /** 隔空投送目标：坞窗照页面那一条投，恢复窗从快照里取 */
  airdrop?: AirdropTarget;
  /** 标题 */
  title: string;
};
