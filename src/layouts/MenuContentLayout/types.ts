/**
 * 菜单内容外壳的 props。
 */

import type { ReactNode } from 'react';

/** 指标值的强调色系：正常墨色、运行 / 成功、异常 / 失败 */
export type MenuContentStatTone = 'normal' | 'ok' | 'danger';

/** 标题右侧的一条指标：标签说明它是什么，值给数字，可选的 hint 是悬停解释 */
export type MenuContentStat = {
  /** 指标名（如「存储」「交换」）：细描边小标签；纯文本指标传空串，整条不渲染标签 */
  label: string;
  /** 指标值（如「13.78 GB 可用」）：稀释一档的墨色，放不下时尾部省略 */
  value: string;
  /** 指标值的色系：运行 / 成功用强调绿、异常用红，默认弱化墨色 */
  tone?: MenuContentStatTone;
  /**
   * 悬停标签时弹的解释：口径、常见的错认、它和其他指标的关系。
   * 不传则该标签不弹提示——数值本身说清了的项不要硬凑一段话。
   */
  hint?: string;
  /** 点击整条指标触发：传入后整条（标签 + 值）成为可点按钮，用于标题栏筛选切换 */
  onToggle?: () => void;
  /** 当前是否处于选中 / 筛选激活态；只在 `onToggle` 存在时有意义 */
  active?: boolean;
};

/**
 * 标题右侧的一条勾选项（如程序坞页的「全部展开」）：与 `stats` 同一行、同一档小字，
 * 前面多一枚复选框。它表达的是「开合到哪一档」，不是一组选项里勾了哪些，
 * 所以三档由 `checked` / `indeterminate` 给出，切换口径归页面。
 */
export type MenuContentCheck = {
  /** 这一项的名字（一个词，排在方框右侧） */
  label: string;
  /** 勾选态；与 `indeterminate` 一起给出选中 / 半选 / 未选三档 */
  checked: boolean;
  /** 半选（一部分展开、一部分收着）：只对复选框有效 */
  indeterminate?: boolean;
  /** 勾选变化：组件只回传新状态，摊平还是收齐由页面决定 */
  onChange: (checked: boolean) => void;
  /** 悬停解释：口径与坑放这里，不往标题行铺长句 */
  hint?: string;
  /** 当前不可切换（一屏上没有可开合的段）：不给热区与小手 */
  disabled?: boolean;
};

/** 菜单内容页外壳的入参 */
export type MenuContentLayoutProps = {
  /** 页面标题：样式由本组件统一，页面只负责传标题内容 */
  title: ReactNode;
  /**
   * 标题右侧的一组指标（如文件页的「存储 13.78 GB 可用 ｜ 内存 2.35 / 8 GB ｜ 交换 3.02 / 4 GB 已用」）：
   * 文案由页面拼好，标签 / 值的样式、条间竖向分割线与截断都由本组件统一；
   * 每条可带 `hint`，悬停标签时由本组件弹一条解释
   */
  stats?: MenuContentStat[];
  /**
   * 标题右侧的勾选项（页面级开合开关，如程序坞页的「全部展开」）：排在 `stats` 之后、
   * 与它们同一行同一档小字，条间同样隔一条竖线；勾选 / 半选态由页面按自己的状态算
   */
  checks?: MenuContentCheck[];
  /** 标题右侧的页面级操作（如服务页的「重启 agent」）；刷新与全屏按钮由本组件内置 */
  actions?: ReactNode;
  /** 内容区是否撑满视口高度并禁止外层滚动（滚动交给内部子区域，如英语看板各列） */
  fill?: boolean;
  /**
   * 这一页有没有可重新读取的数据（默认 `true`）：传 `false` 就不画「刷新当前页面」那颗、
   * `R` 不动作、标题也不再是刷新入口。
   * 现在只有程序坞页传 `false`——条目是 App 层上下文里的 localStorage 状态，
   * 收坞 / 移除当场就变，这一页没有能重新取一遍的东西。
   */
  refreshable?: boolean;
  /**
   * 页面在内容区左侧立了一块**固定**面板（示例：文件页的待拖拽区，宽 `--page-lead-width`，
   * 从顶栏下沿贴在侧栏右缘）时传 `true`：正文（含标题行）整体让开这一列，面板不叠在内容上；
   * 让位量固定为 `--page-lead-width`，侧栏开合时正文不跳。
   */
  leadingInset?: boolean;
  /** 内容 */
  children: ReactNode;
  /** `⌘↑` 回上一层（目录 / 分类文件夹）；不传则该组合键不动作 */
  onNavigateParent?: () => void;
  /** `S` 开合页面自己的筛选面板；不传则该键不动作 */
  onToggleFilter?: () => void;
  /**
   * `Esc` 收掉页面自己的临时状态（文件页用来退出批量拖拽状态并清空待拖拽区）；
   * 不传则该键不接管。全屏时 `Esc` 优先用于退出全屏，不再往下传。
   */
  onEscape?: () => void;
  /** `C` 开合页面自己的收藏面板；不传则该键不动作 */
  onToggleFavorites?: () => void;
  /**
   * 空格收掉页面自己的临时状态（文件页用来取消批量拖拽并清空待拖拽区）；
   * 不传则该键不接管，空格仍归浏览器默认行为 / 聚焦控件。
   */
  onSpace?: () => void;
};
