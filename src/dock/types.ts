/**
 * 程序坞（应用级窗口层）的类型契约。
 *
 * 业务弹窗收起时交出一份「描述符」：稳定 id、程序坞里显示的标题、窗口种类与可序列化快照。
 * 程序坞只认这三样，不认某一页的字段；刷新页面后按快照重新渲染同一扇窗。
 * 恢复动作统一走内置的窗口渲染器（见 `windows/registry.ts`），页面组件不参与恢复，
 * 所以切到别的页面、刷新之后仍能点开程序坞里的项目。
 */

import type { AirdropTarget } from '@/contracts/files';

/**
 * Markdown 预览窗口恢复所需的最小快照：只留定位信息，正文按笔记名从仓库重读。
 * 正文动辄几十 KB，进 localStorage 没有意义——现象是页面不在时首帧空着，
 * 后备窗按 `storageScope` 分派到英语 / 技术 / 公考各自的 adapter 取回，取不到再给一句「笔记已不在仓库」。
 */
export type MarkdownDockSnapshot = {
  title: string;
  storageScope: string;
  relativePath?: string;
  /**
   * 收起时这一篇所在的层级键链（不含根，与页面地址栏的 `?path=` 同一串）。
   * 程序坞页段头的文件夹段点进去要靠它：文档只记相对路径，键里的前缀与父层（`category:` / `group:`）
   * 是页面树自己的口径，程序坞这边推不出来。
   */
  trailKeys?: string[];
  /** 收起时页面已知的隔空投送目标：页内笔记只报仓库名 + 文件名，恢复窗照样能投 */
  airdrop?: AirdropTarget;
};

/** 记录详情窗口的快照：只记 ID 与标题，正文由详情组件自己按 ID 取 */
export type RecordDockSnapshot = {
  recordId: string;
  title: string;
};

/**
 * 坞窗里的媒体条目：只记文件路径。
 * 名称、取图地址与视频封面都能从路径推导（与文件页预览同一套拼法），
 * 所以 localStorage 里一条只占一个路径，而不是「路径 + 名字 + 长 URL」。
 */
export type MediaDockItem = {
  id: string;
};

/** 图片预览窗口快照 */
export type ImageDockSnapshot = {
  activeId: string;
  items: MediaDockItem[];
  storageScope: string;
};

/** 视频预览窗口快照 */
export type VideoDockSnapshot = {
  activeId: string;
  /** 设置里选定的外部播放器名：页面卸载后仍能按它给按钮提示并尝试打开 */
  externalApp?: string;
  items: MediaDockItem[];
  storageScope: string;
};

/**
 * 快捷命令窗口快照：命令清单打开时重新拉取，快照不存内容——
 * 别名 / 函数清单来自本机 shell 配置，收坞期间可能已经改过，重拉才是最新。
 */
export type CliCommandsDockSnapshot = Record<string, never>;

/**
 * Markdown 子区块预览窗口的快照：只留定位信息，整篇正文按 `noteTitle` 从仓库重读，
 * 再用与页面同一套纯解析函数切出这一段。正文不进 localStorage。
 */
export type MarkdownSectionDockSnapshot = {
  /** 来源笔记标题：后备路径按它取回整篇 */
  noteTitle: string;
  /**
   * 来源笔记的相对路径：这一篇的整篇条目 id 按它派生，
   * 于是「返回整篇预览」现收的那一条与页面收进来的是同一条，不会在坞里落成两个图标。
   * 老条目不迁移，缺席时按标题派生。
   */
  relativePath?: string;
  /** 页面偏好命名空间（路由标识）：子预览的全屏 / 字号 / 目录收起按它分组 */
  storageScope: string;
  /** 子预览入口：锚点区块 / 折叠块正文 */
  variant: 'anchor' | 'details';
  /** 区块定位：锚点 id（anchor）或折叠块 key（`details-<下标>`） */
  blockKey: string;
  /** 前后切换口径（anchor：`all` / `section`；details：`all` / `kind` / `section`） */
  scope: string;
  /** 区块标题：正文还没取回时 header 先用 */
  sectionTitle: string;
};

/** 按窗口种类分派的载荷（kind 与快照一一对应，渲染器靠它收窄类型） */
export type DockWindowPayload =
  | { kind: 'markdown-preview'; snapshot: MarkdownDockSnapshot }
  | { kind: 'record-detail'; snapshot: RecordDockSnapshot }
  | { kind: 'image-preview'; snapshot: ImageDockSnapshot }
  | { kind: 'video-preview'; snapshot: VideoDockSnapshot }
  | { kind: 'cli-commands'; snapshot: CliCommandsDockSnapshot }
  | { kind: 'markdown-section'; snapshot: MarkdownSectionDockSnapshot };

/** 可收起的窗口种类 */
export type DockWindowKind = DockWindowPayload['kind'];

/** 持久化在程序坞里的一条：刷新后按它把窗口重新装出来 */
export type DockEntry = DockWindowPayload & {
  /** 稳定 id：同一扇窗重复收起只替换这一条 */
  id: string;
  /** 程序坞 tip 与窗口标题 */
  title: string;
  /**
   * 来源页：这扇窗是从哪一页打开的（页面弹窗取打开时的路由；坞窗里新收的条目沿用窗自己那条的）。
   * 只用于说明来源，不参与恢复；程序坞页的分组段优先按**内容归属**推（见 `dockSourcePage`），
   * 这里只在内容推不出来（记录、命令清单）时兜底。
   */
  page: string;
  /** 收起时间：程序坞内的排序与读取时的超限截断都按它 */
  createdAt: number;
};

/**
 * 弹窗收起时交给程序坞的描述。
 * `createdAt` 与 `page` 由程序坞补，业务侧不用关心。
 */
export type DockDescriptor = DockWindowPayload & {
  /**
   * 当前显示内容对应的条目 id（由内容派生）：决定程序坞里哪颗图标算「正在显示」、
   * X / Esc / 空格在未收录时退回普通关闭、header 计数报哪一格、单键 `M` 作用在谁身上。
   */
  id: string;
  /**
   * 这扇窗自己的条目 id（只有 `origin: 'dock'` 的窗才传，等于打开它的那颗图标）：
   * 窗内翻篇后不再变。开合 / 收起动画按它认框体，图标弱激活、X 移除哪一条、
   * 收起缩回哪颗图标都按它；不传就沿用 `id`（页面弹窗的图标就是自己）。
   */
  surfaceId?: string;
  title: string;
  /**
   * 这扇窗是谁：`page` 是页面里的业务弹窗（收起后要关掉页面状态）；
   * `dock` 是程序坞自己恢复出来的窗口（再收起只是回到程序坞，不关掉这条）。
   */
  origin?: 'page' | 'dock';
  /** 当前不可收起（编辑中 / 上层确认开着）：按钮保留但禁用 */
  disabled?: boolean;
  /**
   * 这一层开在哪扇窗里（二层弹窗，如整篇预览里点开的子区块预览）：
   * 值等于宿主窗登记进弹窗栈的 id。点宿主窗的图标时先收掉这一层、窗留在原地，
   * 不把宿主窗连同它一起收进程序坞。
   */
  nestedIn?: string;
  /**
   * 窗里此刻显示的只是**引用层**（坞窗里点双链临时看另一篇，header 带返回）：
   * 它不是这条窗口的内容，不参与收录——不画收坞按钮、`M` 不动作，
   * 关闭（X / Esc / 遮罩 / 空格）只收掉这一层、回到下面那篇。
   * 不收这一条的话，坞窗关闭会按「窗里正显示的那条不在坞里」把被引用那篇收成新条目。
   */
  reference?: boolean;
};

/**
 * 被删掉的内容：坞条目只记定位，所以按定位就能认出「指向它的那几条」。
 * 三种来源各自对应快照里的一个字段，删除编排不必知道条目 id 怎么拼。
 */
export type DockDeletedContent =
  | { kind: 'note'; noteTitle: string }
  | { kind: 'record'; recordId: string }
  | { kind: 'media'; path: string };

/**
 * 最近一次被删掉的媒体路径：正在展开的坞窗据此把自己快照列表里的这一条去掉。
 * `seq` 只做身份，让同一条路径连续删两次也能再触发一次（值本身没有意义）。
 */
export type DockMediaDeletion = {
  path: string;
  seq: number;
};

/** 顶栏与布局要读的程序坞状态 */
export type DockContextValue = {
  /** 程序坞里当前收着的窗口 */
  entries: readonly DockEntry[];
  /** 正在飞入、还没有长出图标的条目 id：程序坞里先画虚位 */
  receivingIds: readonly string[];
  /**
   * 收进程序坞但实例还留着的那几条 id（见 `src/dock/README.md` 的「收坞不卸载」）：
   * 图标上挂次级暗点，再点不重新取数。
   * 实例有数量与时长上限，被挤掉 / 过期后自动从这里消失。
   */
  parkedEntryIds: readonly string[];
  /**
   * 已经能直接出画的视频条目 id：停着的那份在收起来那一刻量过 `mediaReady`，
   * 正开着的那一扇解出元数据后由窗自己上报。图标上挂半透明小点（停着的才挂）、
   * tip 末尾那枚就绪 tag 写「已就绪」；不在里面的视频条目一律「未就绪」——点开要重新读一遍。
   */
  warmEntryIds: readonly string[];
  /** 坞窗上报「这一条已经能播」：幂等，容器只按条目 id 记一次 */
  reportMediaReady: (id: string) => void;
  /**
   * 程序坞里画最亮实心白点的那条条目 id：窗里正显示这一条；**点图标打开的**窗内容翻到程序坞外时
   * 退成窗挂着的那颗图标（见 `windowOwnerId` 与 `hoverEntryId`），页面里点开接管的窗不退。
   */
  activeEntryId: string | null;
  /**
   * 「窗挂在它上面，但窗内已经翻到一条不在程序坞的内容」的那条条目 id：
   * 这颗图标除了算激活，还强行画成 hover 态（放大 + 图标阴影 + 恢复 tip），
   * 点它会装回它自己的内容。只属于点图标打开的窗，页面唤起的窗没有图标归属。
   */
  hoverEntryId: string | null;
  /**
   * 当前那扇坞窗挂在哪颗图标上：开窗时是打开它的那条，窗内翻到程序坞里另一条时改挂到
   * 那一条（翻到程序坞外的内容不改挂）。收录动作、X 删哪条、`←` / `→` 的格位都按它。
   */
  windowOwnerId: string | null;
  /** 当前打开的全屏弹窗数量：CSS 全屏与浏览器全屏都算 */
  fullscreenCount: number;
  /** 浏览器是否处于原生全屏：右下角控件整个让开（程序坞条按需露出时减淡） */
  nativeFullscreen: boolean;
  /**
   * 当前这扇坞窗是不是铺满着（CSS 铺满与浏览器整屏都算）：
   * 这是**这一扇窗的会话**，不写存储；窗内换内容时跟着新内容走，收起 / 关窗 / 重新打开都回到非全屏。
   */
  windowFullscreen: boolean;
  /** 改当前坞窗的铺满态（坞窗里的全屏开关与整屏同步都落这一份） */
  setWindowFullscreen: (active: boolean) => void;
  /**
   * 程序坞条当前是否展开（与 `app:dock-open` 同步）：收进新窗口与快捷键改这一份并落存储；
   * 进入全屏的临时收起 / 恢复只改本轮界面、不落存储。坞条只按它渲染。
   */
  dockOpen: boolean;
  /**
   * 开合程序坞条，供右下角开关与全站快捷键 `J` 共用。
   * 返回是否真的动作了：坞里一条都没有时返回 `false`（没有可展开的条目，不写状态）。
   */
  toggleDockOpen: () => boolean;
  /**
   * 程序坞窗口上报「当前正在展示哪一条」：
   * 翻篇 / 列表切换后，哪颗图标亮主标记、哪颗画成 hover 态跟着它走；
   * 窗的收录口径与 header 动作不跟它变，仍按 `surfaceId` 那条。
   */
  reportWindowEntry: (id: string | null) => void;
  /** 弹窗上报自己的全屏态；`id` 必须稳定，卸载 / 退出时传 false */
  reportFullscreen: (id: string, active: boolean) => void;
  /**
   * 把一扇窗收进程序坞；`sourceEl` 是窗口框体或整张瓦片，用来做飞入动画。
   * 返回是否真的收进去了：该类格位占满（视频这类占一份停泊保活）时返回 false
   * （不淘汰已有条目、不跑动画），调用方据此不关窗并给提示。整坞不设条数上限。
   */
  minimize: (descriptor: DockDescriptor, sourceEl: HTMLElement | null) => boolean;
  /**
   * 不经弹窗，直接把一条快照收进程序坞；`sourceEl` 是整张瓦片，用来做飞入动画。
   * 返回是否真的收进去了：**该类格位**已满（视频这类占一份停泊保活）时返回 false，
   * 调用方据此不跑飞入动画（提示由 collect 自己发）。整坞不设条数上限，
   * 多出来的条目照收，只是坞条上摆不下（见 `DOCK_BAR_VISIBLE_ENTRIES`）。
   */
  collect: (draft: DockEntryDraft, sourceEl?: HTMLElement | null) => boolean;
  /**
   * 页面里要开的这一条程序坞里正收着：不再新开一扇，直接把坞窗接回来（同 id 的快照先换成
   * 页面这一份）。返回 `true` 表示这次开窗由程序坞接管，调用方不要再开自己的弹窗；
   * 返回 `false` 时照常开——条目不在坞里，或页面弹窗本来就开着（装回它的隐藏态归页面自己）。
   */
  openIfDocked: (draft: DockEntryDraft) => boolean;
  /**
   * 点程序坞里的项目：正显示这一条就收回程序坞；窗是这颗图标开的内容却翻走了，
   * 就把这一条装回那扇窗；其它条目则切过去。同一时刻只留一扇，
   * 切窗整屏左右滑动，不再回坞绕一圈。
   */
  restore: (id: string) => void;
  /** 关闭当前恢复出来的窗口：按统一口径收回到程序坞，条目保留 */
  requestCloseWindow: () => void;
  /**
   * 从程序坞移除一条（编辑模式、瓦片与列表行上的移除）。它正展开着时窗不跟着关：
   * 坞里还有别的条目就切到下一项，只剩这一条才按弹窗默认淡出后删除。
   * 坞窗自己 header 的那一颗走 `removeWindowEntry`，两者口径不同。
   */
  remove: (id: string) => void;
  /**
   * 坞窗自己 header 的「从程序坞移除」与单键 `M`：摘掉窗里正在显示的这一条，整扇窗一起关掉。
   * 不按程序坞顺序切到下一项——坞里其它条目仍在，点图标再开；
   * 页面里点开接管的窗仍只摘图标、窗留在原地（它关窗是回列表那一套）。
   */
  removeWindowEntry: (id: string) => void;
  /**
   * 清空程序坞：条目全删、停着的实例一并释放；正展开的那扇按弹窗默认淡出后收场。
   * 右下角控制组的清空按钮先经 `ClearConfirm` 二次确认，确认后才走它；
   * 动作本身不重复问，别的入口（将来的批量清理）要问也只在自己那层问。
   */
  clear: () => void;
  /**
   * 内容源头被删掉（删笔记 / 记录 / 文件）后摘掉指向它的条目：笔记连同它的子区块、
   * 记录、图片 / 视频；删除文件夹按路径前缀带走整棵子树里的条目。
   * 正在展开的那一条按弹窗淡出收尾后删除，其余直接从存储里摘掉。
   */
  removeDeletedContent: (content: DockDeletedContent) => void;
  /**
   * 最近一次媒体删除：正在展开的坞窗据此把自己快照列表里的这一条去掉，
   * 当前那张被删就顺位切下一张（删文件夹按路径前缀）。
   */
  deletedMedia: DockMediaDeletion | null;
  /** 按程序坞顺序切上一个 / 下一个（`-1` / `1`）；返回是否真的切了 */
  stepWindow: (delta: -1 | 1) => boolean;
  /**
   * 弹窗把自己登记进「当前打开着的窗口栈」：点图标恢复时按它找回同一扇页面弹窗。
   * 返回注销函数，弹窗关闭时调用。
   */
  registerModal: (registration: DockModalRegistration) => () => void;
};

/** 登记进窗口栈的一扇弹窗 */
export type DockModalRegistration = {
  /** 与程序坞条目同源的稳定 id */
  id: string;
  /**
   * 这一扇是谁开的：同一内容页面弹窗与坞窗都可能开着、id 相同，
   * 恢复时按用途挑——收起找坞窗那一扇，接管找页面那一扇。
   */
  origin: 'dock' | 'page';
  /** 点图标 / 同 id 恢复：把这一扇收回程序坞（条目保留） */
  minimize: () => void;
  /**
   * 这一层开在哪扇窗里（二层弹窗）：点宿主窗的图标时先收掉这一层，宿主窗留着。
   * 只有二层弹窗传，宿主窗前的一层不传。
   */
  nestedIn?: string;
  /**
   * 同一内容改由程序坞窗口显示：页面这一扇就地收掉（不跑飞入、不动条目）。
   * 坞窗自己返回空动作。
   */
  dismiss: () => void;
};

/** 由业务侧直接交给程序坞的一条：`page` / `createdAt` 由程序坞补 */
export type DockEntryDraft = DockWindowPayload & {
  id: string;
  title: string;
};

/**
 * 这扇坞窗是被谁唤起来的：`page` 是页面里点开、程序坞里正收着同一条时由坞窗接管；
 * `dock` 是点了程序坞里的那颗图标。
 *
 * 只定窗内「上一个 / 下一个」切哪一份列表——页面唤起的切页面这份（与页面弹窗同口径），
 * 图标唤起的切程序坞条目。关窗 / 收起 / 图标归属都还是坞窗口那一套，不跟它变。
 */
export type DockWindowOpenedFrom = 'page' | 'dock';

/** 恢复出来的窗口渲染器的入参 */
export type DockWindowProps = {
  /** 要恢复的那一条 */
  entry: DockEntry;
  /** 用户关掉这扇窗（X / Esc 与空格、遮罩同口径，都先收回程序坞） */
  onRequestClose: () => void;
  /**
   * 就地复位次数：点回自己那颗图标要「装回自己的内容」时 +1。
   * 窗口体不重建时由它触发复位；不看这个字段的窗（会重建的那种）传进来也不影响。
   */
  resetSeq: number;
};
