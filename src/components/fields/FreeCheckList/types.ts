/** 多选筛选清单的类型：平铺项、父组，以及组件入参。 */

/** 清单里可点的一项 */
export type CheckListItem<T extends string = string> = {
  /** 选项键：勾选集合里存的就是它 */
  key: T;
  /** 展示文案 */
  label: string;
  /** 可选的分类图标（emoji），有就放在文案前 */
  icon?: string;
};

/** 一个父组：父行三态，子项缩进一层 */
export type CheckListGroup<T extends string = string> = {
  key: string;
  label: string;
  /** 可选的分组图标（emoji），有就放在父行文案前 */
  icon?: string;
  items: CheckListItem<T>[];
};

/** 渲染序列：平铺项与父组按数组顺序排 */
export type CheckListEntry<T extends string = string> =
  | ({ kind: 'item' } & CheckListItem<T>)
  | ({ kind: 'group' } & CheckListGroup<T>);

/** 组件入参：条件由页面持有，组件只负责三态与回传 */
export type FreeCheckListProps<T extends string = string> = {
  entries: CheckListEntry<T>[];
  /** 已勾选键；空数组的含义由 `emptyMeansAll` 决定 */
  selected: T[];
  onChange: (keys: T[]) => void;
  /** 「全部…」行的文案，如「全部分类」 */
  allLabel: string;
  /**
   * 空数组是否表示「全部」（筛选口径：一个都没勾 = 不限）。
   * 默认 false：空 = 一个都没选，全选行不勾。
   */
  emptyMeansAll?: boolean;
  /**
   * 是否可折叠：长清单收起成一行「『全部…』+ 已选摘要 + 箭头」，
   * 展开后才铺子项；短清单不必开。
   */
  collapsible?: boolean;
  /** 首次挂载是否收起（仅 `collapsible` 时生效，之后由用户点箭头控制） */
  defaultCollapsed?: boolean;
};
