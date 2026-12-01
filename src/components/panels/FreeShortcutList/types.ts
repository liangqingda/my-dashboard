/**
 * 设置面板里的快捷键清单：一条一行，动作在左、键帽在右。
 *
 * 动作文案与键位都由调用方给：这里只锁「两列还是单列、放不下只挤文案、键帽不缩」这套外观，
 * 不认识任何一条具体键位。全站快捷键的键位与文案另见 `@/utils/global-shortcuts`。
 */

/** 一条快捷键：动作在左、键位在右 */
export type ShortcutRow = {
  /** 这一下做什么 */
  action: string;
  /** 键位：逐枚画成键帽，例如 `['⌘', '←']` */
  keys: readonly string[];
};

/** 快捷键清单的入参 */
export type FreeShortcutListProps = {
  /** 要列出的快捷键 */
  rows: readonly ShortcutRow[];
  /** 列数：默认 2；窄面板（顶栏设置 360px）传 1，长文案才不被挤成省略号 */
  columns?: 1 | 2;
};
