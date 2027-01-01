/**
 * 置物架（应用级窗口层）的类型契约。
 *
 * 业务弹窗收起时交出一份「描述符」：稳定 id、置物架里显示的标题、窗口种类与可序列化快照。
 * 置物架只认这三样，不认某一页的字段；刷新页面后按快照重新渲染同一扇窗。
 * 恢复动作统一走内置的窗口渲染器（见 `windows/registry.ts`），页面组件不参与恢复，
 * 所以切到别的页面、刷新之后仍能点开置物架里的项目。
 */

import type { AirdropTarget } from '@/contracts/files';

/**
 * Markdown 预览窗口恢复所需的最小快照：只留定位信息，正文按笔记名从仓库重读。
 * 正文动辄几十 KB，进 localStorage 没有意义——现象是页面不在时首帧空着，
 * 后备窗按 `storageScope` 分派到英语 / 技术 / 公考各自的 adapter 取回，取不到再给一句「笔记已不在仓库」。
 */
export type MarkdownShelfSnapshot = {
  title: string;
  storageScope: string;
  relativePath?: string;
  /**
   * 收起时这一篇所在的层级键链（不含根，与页面地址栏的 `?path=` 同一串）。
   * 置物架页段头的文件夹段点进去要靠它：文档只记相对路径，键里的前缀与父层（`category:` / `group:`）
   * 是页面树自己的口径，置物架这边推不出来。
   */
  trailKeys?: string[];
  /** 收起时页面已知的隔空投送目标：页内笔记只报仓库名 + 文件名，恢复窗照样能投 */
  airdrop?: AirdropTarget;
};

/** 记录详情窗口的快照：只记 ID 与标题，正文由详情组件自己按 ID 取 */
export type RecordShelfSnapshot = {
  recordId: string;
  title: string;
};

/**
 * 架窗里的媒体条目：只记文件路径。
 * 名称、取图地址与视频封面都能从路径推导（与文件页预览同一套拼法），
 * 所以 localStorage 里一条只占一个路径，而不是「路径 + 名字 + 长 URL」。
 */
export type MediaShelfItem = {
  id: string;
};

/** 图片预览窗口快照 */
export type ImageShelfSnapshot = {
  activeId: string;
  items: MediaShelfItem[];
  storageScope: string;
};

/** 视频预览窗口快照 */
export type VideoShelfSnapshot = {
  activeId: string;
  /** 设置里选定的外部播放器名：页面卸载后仍能按它给按钮提示并尝试打开 */
  externalApp?: string;
  items: MediaShelfItem[];
  storageScope: string;
};

/**
 * 快捷命令窗口快照：命令清单打开时重新拉取，快照不存内容——
 * 别名 / 函数清单来自本机 shell 配置，收架期间可能已经改过，重拉才是最新。
 */
export type CliCommandsShelfSnapshot = Record<string, never>;

/** 按窗口种类分派的载荷（kind 与快照一一对应，渲染器靠它收窄类型） */
export type ShelfWindowPayload =
  | { kind: 'markdown-preview'; snapshot: MarkdownShelfSnapshot }
  | { kind: 'record-detail'; snapshot: RecordShelfSnapshot }
  | { kind: 'image-preview'; snapshot: ImageShelfSnapshot }
  | { kind: 'video-preview'; snapshot: VideoShelfSnapshot }
  | { kind: 'cli-commands'; snapshot: CliCommandsShelfSnapshot };

/** 可收起的窗口种类 */
export type ShelfWindowKind = ShelfWindowPayload['kind'];

/** 持久化在置物架里的一条：刷新后按它把窗口重新装出来 */
export type ShelfEntry = ShelfWindowPayload & {
  /** 稳定 id：同一扇窗重复收起只替换这一条 */
  id: string;
  /** 置物架 tip 与窗口标题 */
  title: string;
  /**
   * 来源页：这扇窗是从哪一页打开的（页面弹窗取打开时的路由；架窗里新收的条目沿用窗自己那条的）。
   * 只用于说明来源，不参与恢复；置物架页的分组段优先按**内容归属**推（见 `shelfSourcePage`），
   * 这里只在内容推不出来（记录、命令清单）时兜底。
   */
  page: string;
  /** 收起时间：置物架内的排序与读取时的超限截断都按它 */
  createdAt: number;
};

/**
 * 弹窗收起时交给置物架的描述。
 * `createdAt` 与 `page` 由置物架补，业务侧不用关心。
 */
export type ShelfDescriptor = ShelfWindowPayload & {
  /**
   * 当前显示内容对应的条目 id（由内容派生）：决定置物架里哪颗图标算「正在显示」、
   * X / Esc / 空格在未收录时退回普通关闭、header 计数报哪一格、单键 `M` 作用在谁身上。
   */
  id: string;
  /**
   * 这扇窗自己的条目 id（只有 `origin: 'shelf'` 的窗才传，等于打开它的那颗图标）：
   * 窗内翻篇后不再变。开合 / 收起动画按它认框体，图标弱激活、X 移除哪一条、
   * 收起缩回哪颗图标都按它；不传就沿用 `id`（页面弹窗的图标就是自己）。
   */
  surfaceId?: string;
  title: string;
  /**
   * 这扇窗是谁：`page` 是页面里的业务弹窗（收起后要关掉页面状态）；
   * `shelf` 是置物架自己恢复出来的窗口（再收起只是回到置物架，不关掉这条）。
   */
  origin?: 'page' | 'shelf';
  /** 当前不可收起（编辑中 / 上层确认开着）：按钮保留但禁用 */
  disabled?: boolean;
  /**
   * 窗里此刻显示的只是**引用层**（架窗里点双链临时看另一篇，header 带返回）：
   * 它不是这条窗口的内容，不参与收录——不画收架按钮、`M` 不动作，
   * 关闭（X / Esc / 遮罩 / 空格）只收掉这一层、回到下面那篇。
   * 不收这一条的话，架窗关闭会按「窗里正显示的那条不在架里」把被引用那篇收成新条目。
   */
  reference?: boolean;
};

/**
 * 被删掉的内容：架条目只记定位，所以按定位就能认出「指向它的那几条」。
 * 三种来源各自对应快照里的一个字段，删除编排不必知道条目 id 怎么拼。
 */
export type ShelfDeletedContent =
  | { kind: 'note'; noteTitle: string }
  | { kind: 'record'; recordId: string }
  | { kind: 'media'; path: string };

/**
 * 最近一次被删掉的媒体路径：正在展开的架窗据此把自己快照列表里的这一条去掉。
 * `seq` 只做身份，让同一条路径连续删两次也能再触发一次（值本身没有意义）。
 */
export type ShelfMediaDeletion = {
  path: string;
  seq: number;
};

/** 顶栏与布局要读的置物架状态 */
export type ShelfContextValue = {
  /** 置物架里当前收着的窗口 */
  entries: readonly ShelfEntry[];
  /** 正在飞入、还没有长出图标的条目 id：置物架里先画虚位 */
  receivingIds: readonly string[];
  /**
   * 收进置物架但实例还留着的那几条 id（见 `src/shelf/README.md` 的「收架不卸载」）：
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
  /** 架窗上报「这一条已经能播」：幂等，容器只按条目 id 记一次 */
  reportMediaReady: (id: string) => void;
  /**
   * 置物架里画最亮实心白点的那条条目 id：窗里正显示这一条；**点图标打开的**窗内容翻到置物架外时
   * 退成窗挂着的那颗图标（见 `windowOwnerId` 与 `hoverEntryId`），页面里点开接管的窗不退。
   */
  activeEntryId: string | null;
  /**
   * 「窗挂在它上面，但窗内已经翻到一条不在置物架的内容」的那条条目 id：
   * 这颗图标除了算激活，还强行画成 hover 态（放大 + 图标阴影 + 恢复 tip），
   * 点它会装回它自己的内容。只属于点图标打开的窗，页面唤起的窗没有图标归属。
   */
  hoverEntryId: string | null;
  /**
   * 当前那扇架窗挂在哪颗图标上：开窗时是打开它的那条，窗内翻到置物架里另一条时改挂到
   * 那一条（翻到置物架外的内容不改挂）。收录动作、X 删哪条、`←` / `→` 的格位都按它。
   */
  windowOwnerId: string | null;
  /** 当前打开的全屏弹窗数量：CSS 全屏与浏览器全屏都算 */
  fullscreenCount: number;
  /** 浏览器是否处于原生全屏：右下角控件整个让开（置物架条按需露出时减淡） */
  nativeFullscreen: boolean;
  /**
   * 当前这扇架窗是不是铺满着（CSS 铺满与浏览器整屏都算）：
   * 这是**这一扇窗的会话**，不写存储；窗内换内容时跟着新内容走，收起 / 关窗 / 重新打开都回到非全屏。
   */
  windowFullscreen: boolean;
  /** 改当前架窗的铺满态（架窗里的全屏开关与整屏同步都落这一份） */
  setWindowFullscreen: (active: boolean) => void;
  /**
   * 置物架条当前是否展开（与 `app:shelf-open` 同步）：收进新窗口与快捷键改这一份并落存储；
   * 进入全屏的临时收起 / 恢复只改本轮界面、不落存储。架条只按它渲染。
   */
  shelfOpen: boolean;
  /**
   * 开合置物架条，供右下角开关与全站快捷键 `J` 共用。
   * 返回是否真的动作了：架里一条都没有时返回 `false`（没有可展开的条目，不写状态）。
   */
  toggleShelfOpen: () => boolean;
  /**
   * 置物架窗口上报「当前正在展示哪一条」：
   * 翻篇 / 列表切换后，哪颗图标亮主标记、哪颗画成 hover 态跟着它走；
   * 窗的收录口径与 header 动作不跟它变，仍按 `surfaceId` 那条。
   */
  reportWindowEntry: (id: string | null) => void;
  /** 弹窗上报自己的全屏态；`id` 必须稳定，卸载 / 退出时传 false */
  reportFullscreen: (id: string, active: boolean) => void;
  /**
   * 把一扇窗收进置物架；`sourceEl` 是窗口框体或整张瓦片，用来做飞入动画。
   * 返回是否真的收进去了：该类格位占满（视频这类占一份停泊保活）时返回 false
   * （不淘汰已有条目、不跑动画），调用方据此不关窗并给提示。整架不设条数上限。
   */
  minimize: (descriptor: ShelfDescriptor, sourceEl: HTMLElement | null) => boolean;
  /**
   * 不经弹窗，直接把一条快照收进置物架；`sourceEl` 是整张瓦片，用来做飞入动画。
   * 返回是否真的收进去了：**该类格位**已满（视频这类占一份停泊保活）时返回 false，
   * 调用方据此不跑飞入动画（提示由 collect 自己发）。整架不设条数上限，
   * 多出来的条目照收，只是架条上摆不下（见 `SHELF_BAR_VISIBLE_ENTRIES`）。
   */
  collect: (draft: ShelfEntryDraft, sourceEl?: HTMLElement | null) => boolean;
  /**
   * 页面里要开的这一条置物架里正收着：不再新开一扇，直接把架窗接回来（同 id 的快照先换成
   * 页面这一份）。返回 `true` 表示这次开窗由置物架接管，调用方不要再开自己的弹窗；
   * 返回 `false` 时照常开——条目不在架里，或页面弹窗本来就开着（装回它的隐藏态归页面自己）。
   */
  openIfShelved: (draft: ShelfEntryDraft) => boolean;
  /**
   * 点置物架里的项目：正显示这一条就收回置物架；窗是这颗图标开的内容却翻走了，
   * 就把这一条装回那扇窗；其它条目则切过去。同一时刻只留一扇，
   * 切窗整屏左右滑动，不再回架绕一圈。
   */
  restore: (id: string) => void;
  /** 关闭当前恢复出来的窗口：按统一口径收回到置物架，条目保留 */
  requestCloseWindow: () => void;
  /**
   * 从置物架移除一条。它正展开着时窗不跟着关：架里还有别的条目就切到下一项，
   * 只剩这一条才按弹窗默认淡出后删除。
   */
  remove: (id: string) => void;
  /**
   * 清空置物架：条目全删、停着的实例一并释放；正展开的那扇按弹窗默认淡出后收场。
   * 右下角控制组的清空按钮先经 `ClearConfirm` 二次确认，确认后才走它；
   * 动作本身不重复问，别的入口（将来的批量清理）要问也只在自己那层问。
   */
  clear: () => void;
  /**
   * 内容源头被删掉（删笔记 / 记录 / 文件）后摘掉指向它的条目：
   * 记录、图片 / 视频；删除文件夹按路径前缀带走整棵子树里的条目。
   * 正在展开的那一条按弹窗淡出收尾后删除，其余直接从存储里摘掉。
   */
  removeDeletedContent: (content: ShelfDeletedContent) => void;
  /**
   * 最近一次媒体删除：正在展开的架窗据此把自己快照列表里的这一条去掉，
   * 当前那张被删就顺位切下一张（删文件夹按路径前缀）。
   */
  deletedMedia: ShelfMediaDeletion | null;
  /** 按置物架顺序切上一个 / 下一个（`-1` / `1`）；返回是否真的切了 */
  stepWindow: (delta: -1 | 1) => boolean;
  /**
   * 弹窗把自己登记进「当前打开着的窗口栈」：点图标恢复时按它找回同一扇页面弹窗。
   * 返回注销函数，弹窗关闭时调用。
   */
  registerModal: (registration: ShelfModalRegistration) => () => void;
};

/** 登记进窗口栈的一扇弹窗 */
export type ShelfModalRegistration = {
  /** 与置物架条目同源的稳定 id */
  id: string;
  /**
   * 这一扇是谁开的：同一内容页面弹窗与架窗都可能开着、id 相同，
   * 恢复时按用途挑——收起找架窗那一扇，接管找页面那一扇。
   */
  origin: 'shelf' | 'page';
  /** 点图标 / 同 id 恢复：把这一扇收回置物架（条目保留） */
  minimize: () => void;
  /**
   * 同一内容改由置物架窗口显示：页面这一扇就地收掉（不跑飞入、不动条目）。
   * 架窗自己返回空动作。
   */
  dismiss: () => void;
};

/** 由业务侧直接交给置物架的一条：`page` / `createdAt` 由置物架补 */
export type ShelfEntryDraft = ShelfWindowPayload & {
  id: string;
  title: string;
};

/**
 * 这扇架窗是被谁唤起来的：`page` 是页面里点开、置物架里正收着同一条时由架窗接管；
 * `shelf` 是点了置物架里的那颗图标。
 *
 * 只定窗内「上一个 / 下一个」切哪一份列表——页面唤起的切页面这份（与页面弹窗同口径），
 * 图标唤起的切置物架条目。关窗 / 收起 / 图标归属都还是架窗口那一套，不跟它变。
 */
export type ShelfWindowOpenedFrom = 'page' | 'shelf';

/** 恢复出来的窗口渲染器的入参 */
export type ShelfWindowProps = {
  /** 要恢复的那一条 */
  entry: ShelfEntry;
  /** 用户关掉这扇窗（X / Esc 与空格、遮罩同口径，都先收回置物架） */
  onRequestClose: () => void;
  /**
   * 就地复位次数：点回自己那颗图标要「装回自己的内容」时 +1。
   * 窗口体不重建时由它触发复位；不看这个字段的窗（会重建的那种）传进来也不影响。
   */
  resetSeq: number;
};
