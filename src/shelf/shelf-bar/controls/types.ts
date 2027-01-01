/**
 * 右下角控制组的渲染参数：架条只给状态与动作，布局、收起与弹出都留在控制组自己。
 */
export type ShelfControlsProps = {
  /** 置物架里的条目数：开关角标上画一份，展开 / 收起都显示 */
  count: number;
  /** 全屏期间置物架仍展示：整组先虚化让出内容 */
  dim: boolean;
  /** 编辑模式：编辑按钮保持弹出，图标换成完成 */
  editing: boolean;
  /** 置物架为空：开关置灰，文案改成「还没有收起的窗口」 */
  empty: boolean;
  /** 全屏 / 有全屏弹窗：整组让开 */
  hidden: boolean;
  /** 置物架条当前展开 */
  open: boolean;
  /** 点清空按钮：先弹二次确认，确认后才把条目全部移除 */
  onClear: () => void;
  /** 点编辑按钮：进入 / 退出编辑模式 */
  onEditToggle: () => void;
  /** 点最下面开关：展开 / 收起置物架 */
  onToggle: () => void;
};
