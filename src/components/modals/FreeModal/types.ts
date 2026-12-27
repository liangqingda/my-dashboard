import type { CSSProperties, ReactNode } from 'react';

import type { DockDescriptor } from '@/dock/types';

/** 程序坞描述：给了它，header 的关闭按钮左边才会出现「收起到程序坞」 */
export type FreeModalDock = DockDescriptor;

/**
 * 列表快捷键（`L`）的契约：三扇预览弹窗的「这一窗有哪几条」（Markdown 文件列表 / 图片列表 /
 * 视频选集）共用这一个键，弹层与开合状态归调用方，外壳只管键位。
 */
export type FreeModalListToggle = {
  /** 真正的开合动作 */
  onToggle: () => void;
  /**
   * 列表弹层锚在浮层 header 的那颗按钮上（图片列表）：header 藏着时外壳先把 header 浮出来、
   * 等它落位（`HEADER_REVEAL_DURATION`）再调 `onToggle`——收起态整条上移，按那个位置
   * 开出来的弹层会浮高一整条；等落位期间再按一下当作取消。
   * 不传表示列表不在 header 上（视频选集在控制栏里，由视频自己先亮控制栏），外壳只管按键。
   */
  anchoredInHeader?: boolean;
};

/** 上一个 / 下一个：某一端到头时传 null，按钮置灰 */
export type FreeModalNav = {
  /** 当前位置（从 1 开始） */
  index: number;
  /** 总数 */
  total: number;
  /** 上一个；null 表示到头 */
  onPrevious: (() => void) | null;
  /** 下一个；null 表示到头 */
  onNext: (() => void) | null;
  /** 按钮与 tip 的文案，默认「上一个」/「下一个」 */
  previousLabel?: string;
  nextLabel?: string;
  /** 快捷键提示，只进 tooltip（如 `[ / ←`） */
  shortcutHint?: string;
  /** 整组禁用（如正在编辑、还没加载完）：按钮保留、不可点 */
  disabled?: boolean;
};

/**
 * header 最左的「返回上一层」：叠在另一扇弹窗之上的那一层传（如整篇预览里点开的子区块预览）。
 * 动作与行尾 X 同一口径——收掉这一层，底下那一层还留着；图标与文案只是把层级说清楚。
 */
export type FreeModalBack = {
  /** 按钮文案，同时进 tooltip 与 `aria-label`，默认「返回」 */
  label?: string;
  /** tooltip 要补充的话（`label` 仍作 `aria-label`）：动作有额外后果时写在这里，别另弹通知 */
  hint?: string;
  /** 点它的动作，默认与行尾 X 同一口径（收掉这一层）；返回的是另一扇窗时由调用方给 */
  onClick?: () => void;
};

/** 全屏开关由调用方持有（状态要参与正文排版），这里只给按钮 */
export type FreeModalFullscreen = {
  /** 当前是否铺满视口 */
  active: boolean;
  /** 切换全屏；不传则 `F` 键不动作 */
  onToggle?: () => void;
  /**
   * 是否在 header 画切换按钮，默认 `true`。
   * 传 `false` 只收掉按钮：`onToggle` 给了的话 `F` 键照常生效；进编辑这类不该换阅读尺寸的场景，
   * 按钮与回调都不给，只保留「当前是否铺满」这一层外观。
   */
  showToggle?: boolean;
  /**
   * 上报给程序坞的全屏态，默认跟随 `active`。
   * 业务自己实现铺满（如视频的网页全屏）但不想让外壳也切成 Mantine 全屏时，用它单独上报。
   */
  reportActive?: boolean;
  /**
   * 用户自己退出整屏的次数：整屏里 Esc 被浏览器吞掉（页面收不到 keydown），
   * 业务把 `useBrowserFullscreen` 的 `userExitTick` 原样传进来，外壳按 Esc 同一口径收场
   * （`onRequestEscape` 有就执行它，否则 `closeOnEscape` 时关窗）。
   * 我们主动 `exit`（按钮 / `F` / 收起 / 关窗）不算，不进这个计数。
   */
  userExitTick?: number;
};

/**
 * header「复制」能力的快捷键配置：给了文本，`C` 就把这段写进剪贴板。
 * 文本与提示文案由调用方给（复制的是路径还是记录 ID 只有业务侧知道），
 * 键位、通知 id 与成功反馈时长统一由外壳处理。
 */
export type FreeModalCopy = {
  /** 要写进剪贴板的文本 */
  text: string;
  /** 复制成功的提示文案（如「相对路径已复制」） */
  message: string;
};

/**
 * 媒体类内容的快捷键能力：给了 `onTogglePlay`，空格就切换播放 / 暂停，
 * 而不是关窗（视频看完通常按空格暂停，不按空格关窗）。键位收在外壳里，业务侧只给动作。
 */
export type FreeModalMedia = {
  /** 切换播放 / 暂停；不传则空格仍按 `closeOnSpace` 处理 */
  onTogglePlay?: () => void;
};

/** 方向键的两种去向：回到调用方当快进 / 后退，或留在外壳里翻篇 */
export type FreeModalSeekDirection = 'backward' | 'forward';

/**
 * header 浮层的显隐契约：指针一动浮出、静止 1s 收起。
 * 前提是 header 已经改成浮层（见 `FreeModalProps.headerOverlay`）。
 */
export type FreeModalHeaderOverlay = {
  /** 暂停唤出并恒为可见：设置面板 / 二次确认开着时传 */
  suspended?: boolean;
  /**
   * 指针在这里面活动不算唤出，指针一进来 header 就收起、也不再排收起计时：
   * 给播放器控制栏这类自带显隐节奏的 chrome 用——在上面操作不该把 header 顶出来。
   */
  ignoreSelector?: string;
};

/** 基础弹窗外壳的入参 */
export type FreeModalProps = {
  /** 是否打开 */
  opened: boolean;
  /**
   * `opened` 为假时是否保留框体与内容（只在程序坞「收坞不卸载」里用）：
   * 内容留在 DOM 里、组件库按隐藏处理，键盘与焦点陷阱随之停用；
   * 想让媒体接着上次的实例（不重新读盘）时才传，普通弹窗关掉就该卸载。
   */
  keepMounted?: boolean;
  /** 关闭（Esc、点遮罩、点关闭按钮都走它） */
  onClose: () => void;
  /** header 标题（文件名 / 条目名）：单行放不下才省略并弹 tip，走 `FreeTruncatedText` */
  title: string;
  /** 正文 */
  children: ReactNode;
  /**
   * 遮罩色调：`light`（默认）是普通弹窗的浅色毛玻璃；`dark` 给图片 / 视频这类媒体预览——
   * 画面要靠深底才看得准，浅色玻璃会把画面冲淡。两档的虚化与饱和同一套，只换底色。
   */
  overlayTone?: 'light' | 'dark';
  /**
   * header 浮层：只给媒体预览（图片 / 视频）这类「打开先看画面」的弹窗用。
   * 给了它，header 就不在正文上方占一行，而是绝对定位浮在正文顶部（相对 `.content`，否则会爬到
   * 视口顶部）、走毛玻璃底；隐藏时淡出上移且不接收指针事件（按钮不卸载）。
   * 显隐由外壳跟指针接管：鼠标一动浮出、静止 1s 收起；`suspended` 暂停唤出。
   */
  headerOverlay?: FreeModalHeaderOverlay;
  /** 媒体快捷键：传了 `media`，空格切播放 / 暂停而不是关窗；`m` 仍归程序坞，静音走播放器控制栏的音量按钮 */
  media?: FreeModalMedia;
  /** header 内所有 tip 固定深底浅字、不随主题反转：媒体预览压在画面上的提示用 */
  tipDark?: boolean;
  /**
   * `Enter` 截当前画面（视频预览的存帧）。键位归外壳，动作与落盘归调用方；
   * 不传则该键不动作。
   */
  onCapture?: () => void;
  /**
   * 列表快捷键（`L`）的契约：三扇预览弹窗的「这一窗有哪几条」共用这一个键，
   * 弹层与开合状态归调用方，外壳只管键位。
   */
  listToggle?: FreeModalListToggle;
  /**
   * ← / → 的方向键去向：传了就交给调用方（视频快进 / 后退），翻篇只剩 `[` / `]`；
   * 不传则方向键照旧翻篇。两种归属同一时刻只该有一种，所以用「给不给动作」表达。
   */
  onSeek?: (direction: FreeModalSeekDirection) => void;
  /** 翻页与计数；不传则 header 只有标题 */
  nav?: FreeModalNav;
  /**
   * 阅读类窗（笔记 / 区块）自带内容翻篇：点图标打开的坞窗里，header 计数与 ← / → /
   * `[` / `]` 都跟内容这份列表走，不切程序坞条目；切坞条目仍走坞页图标与 `⌘←` / `⌘→`。
   * 不传（默认）沿用坞窗口径：切程序坞条目。
   */
  ownContentNav?: boolean;
  /**
   * header 最左的「返回上一层」按钮（排在翻页之前，与翻页组之间画一条竖线）：
   * 只有叠在父弹窗之上的那一层传，动作与 X 同一口径。
   */
  back?: FreeModalBack;
  /** header 右侧第一组操作（阅读类：复制、筛选、刷新…） */
  headerActions?: ReactNode;
  /** 第二组的末尾位（如删除）：排在组间竖线之后、固定操作组之前 */
  headerTail?: ReactNode;
  /** 第二组操作：与第一组之间画一条竖线（如编辑流程），`headerTail` 也归这一组 */
  headerSecondary?: ReactNode;
  /**
   * 固定操作组的开头位：与收起到程序坞 / 隔空投送 / 全屏**同一组**，排在它们左边、组间竖线右边
   * （与相邻那颗之间不画竖线）。每扇预览都有的入口（如列表）传这里，别塞进 `headerActions`。
   */
  headerFixedLeading?: ReactNode;
  /**
   * 固定操作组的中段位：与收起到程序坞 / 全屏**同一组**，排在收坞按钮右边、全屏左边
   * （不再多画组间竖线）。要「贴着窗口形态那几颗」的动作传这里（如隔空投送），
   * 别塞进 `headerActions`——那一组在竖线左边，与固定操作分属两组。
   */
  headerFixedTail?: ReactNode;
  /** 全屏开关；不传则不显示全屏按钮 */
  fullscreen?: FreeModalFullscreen;
  /**
   * 只做原地淡入淡出、不做从打开点放大 / 缩回的几何位移：叠在父弹窗之上的引用层传，
   * 切换时父层不动、引用层原地浮现。
   */
  fadeOnly?: boolean;
  /**
   * 复制能力：给了文本，`C` 键就把这段写进剪贴板（与 header 复制按钮同一口径）。
   * 业务弹窗只决定「复制什么」，键位与通知归外壳。
   */
  copy?: FreeModalCopy;
  /**
   * 删除请求：给了回调，`Delete` / `Backspace` 就触发它。
   * 只应打开二次确认层，不在这里直接删；确认层与真正的删除动作归调用方。
   */
  onRequestDelete?: (() => void) | null;
  /**
   * 业务自己的单键动作（键名小写 → 动作），跟着弹窗这一套监听走、只在本窗开着时生效：
   * 业务弹窗要加一个快捷键就传这里，不要自己 `addEventListener`。
   */
  extraKeys?: Readonly<Record<string, () => void>>;
  /** 是否显示关闭按钮，默认显示 */
  closeButton?: boolean;
  /** Esc 是否关闭，默认是；上层浮层打开时由调用方关掉 */
  closeOnEscape?: boolean;
  /**
   * Esc 的接管：给了它，Esc 先执行这个动作、这一下不关窗（如裁剪这类「窗内还有一层模式」，
   * 先退出模式而不是把整扇窗关掉）；不给则仍按 `closeOnEscape` 关窗。
   */
  onRequestEscape?: (() => void) | null;
  /**
   * 点遮罩是否关窗（默认关）。媒体预览关掉它：切到别的应用再切回来、
   * 或者从别处拉播放器时，落点很容易落在遮罩上，一次误点就把预览关了。
   */
  closeOnClickOutside?: boolean;
  /** 空格是否关闭，默认跟随 `closeOnEscape`（编辑态、上层浮层开着时一起收掉） */
  closeOnSpace?: boolean;
  /**
   * 空格触发关闭时的口径：`dismiss`（默认）是「收回程序坞」——已收录的窗条目保留；
   * `close` 与行尾 X 同一口径，真关（坞窗连条目一起移除）。只在 `closeOnSpace` 生效时有意义。
   */
  spaceAction?: 'dismiss' | 'close';
  /**
   * 窗内翻到程序坞外时空格是否先装回这一窗自己的内容（默认 `true`，与点那颗 hover 态的图标同口径）。
   * 自己带空格去向设置的窗（视频预览：播放 / 暂停、收进程序坞、关闭弹窗）传 `false`，
   * 空格始终按它的设置走，不因图标处于 hover 态改口径。
   */
  restoreOwnerOnSpace?: boolean;
  /** 整组收掉翻页 / 全屏快捷键（加载中、上层浮层开着时传 false） */
  shortcutsEnabled?: boolean;
  /**
   * 本窗叠在别的弹窗上面、且永远在最上面（目前的用法只有确认层）：开着期间其它 `FreeModal`
   * 的 Esc / 空格 / 整套快捷键与焦点陷阱自动让位，一次按键只关最上面那层。
   * 叠层下方的窗不用再各传 `closeOnEscape={!confirming}` 这类口径。
   */
  topLayer?: boolean;
  /**
   * 收起到程序坞：给了它，header 关闭按钮左边固定多一颗最小化按钮，
   * 点它 / 按单键 `M` 切它的收录状态：已收录移除、未收录加入（条目与快照由调用方给，见 `@/dock/types`）。
   * 编辑中、上层确认开着时用 `disabled` 保留按钮位置但不让收。
   */
  dock?: FreeModalDock;
  /**
   * 程序坞动画找框体用的根节点 id：与 `dock` 分开给，正文还没加载、还不能收进程序坞时
   * 也要让恢复动画量得到框体；传了 `dock` 时默认沿用 `dock.surfaceId ?? dock.id`。
   */
  surfaceId?: string;
  /** 是否把焦点锁在弹窗里，默认是 */
  trapFocus?: boolean;
  /**
   * 收起到程序坞前先执行（如退出整屏 / 网页全屏）：它会等 Promise 完成再测窗口落点，
   * 避免按全屏时的几何位置做收起动画。
   */
  beforeMinimize?: () => Promise<void> | void;
  /**
   * 页面弹窗收进程序坞时改走它：只把弹窗隐藏、保留页面正文与编辑能力；
   * 不传则照旧走 `onClose`。
   */
  onMinimize?: () => void;
  /** 是否垂直居中，默认是；只对非铺满档有意义（铺满档贴着下沿摆） */
  centered?: boolean;
  /**
   * 非全屏框体的两种档位：
   * - `fill`（默认）：内容会长到多大说不准的阅读 / 详情 / 媒体窗用这一档。**只有从程序坞图标
   *   打开的那一扇、且坞条露着时**才铺满坞条上方那一整块（上沿与左右贴边、下沿让开坞条、
   *   宽度铺到视口两侧、贴下沿摆），尺寸跟着坞条显隐当场变；页面里打开的、以及坞条收起时的
   *   坞窗，都是居中旧档（上下同一档留白、宽度走 `size`、四边描边与圆角都在）；
   * - `fixed`：固定尺寸，宽度走 `size`、高度随内容（上限同为非全屏可用高度），框体居中。
   *   只给内容量确定、明显不多的窗（确认、短表单、快捷命令这类），不跟视口长。
   */
  frame?: 'fill' | 'fixed';
  /** 宽度档位，默认 `min(1200px, 92vw)`；铺满坞条上方时不吃它，铺到视口两侧 */
  size?: number | string;
  /** 关闭按钮的 aria-label，默认「关闭」 */
  closeLabel?: string;
  /** 追加到框体上的类名（只加增量，不复制框体样式） */
  contentClassName?: string;
  /** 追加到 Mantine 内层定位容器上的类名（全屏时清掉它两侧的 5vw 内边距） */
  innerClassName?: string;
  /** 追加到正文容器上的类名 */
  bodyClassName?: string;
  /**
   * 追加到框体上的内联尺寸：只给「同一套外观、但要再补一条高度」的场景用
   * （如让正文一层撑满框体），框体边框 / 圆角 / 底色仍归本组件。
   */
  contentStyle?: CSSProperties;
  /**
   * 层级：默认走组件库的弹窗档。叠在另一层弹窗之上、又必须盖住它时由调用方显式抬高
   * （典型是二次确认层压在预览弹窗上：两扇窗都用默认值时，谁先挂载谁在下）。
   */
  zIndex?: number;
};
