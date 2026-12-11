/**
 * 图标按钮的契约：图标 + 一句人话，语气只改颜色、尺寸按档、tooltip 在指到时才挂。
 */

import type { MouseEvent, ReactNode, Ref } from 'react';

/**
 * 语气：决定颜色，不改形状。
 *
 * `soft` 比常规深一档（`--app-ink-soft`）：给全局顶栏这类「一直挂在界面上、又不与页面内容
 * 抢色」的控件位置用；页面标题栏、表格操作列仍走常规档。
 * `ok` 是「状态已成立」的标记绿（`--app-status-ok`）：已收录进程序坞这类「已经在里面」的按钮用。
 */
export type FreeIconActionTone = 'normal' | 'accent' | 'danger' | 'ok' | 'soft';

/**
 * tip 归谁挂：`hover` 本组件自己挂（被指到时才创建）；
 * `none` 只给按钮本体——由外壳自己管提示（如 `IconPopoverButton` 那种要拼状态与键位的弹层壳）。
 */
export type FreeIconActionTooltip = 'hover' | 'none';

/** 尺寸档：字段旁 / 标题栏与表格操作列 / 编辑态那排主操作；数字直接给按钮边长（px） */
export type FreeIconActionSize = 'xs' | 'sm' | 'lg' | number;

/** 图标按钮的入参 */
export type FreeIconActionProps = {
  /** 图标元素 */
  children: ReactNode;
  /** 按钮含义：aria-label 与默认 tooltip 用同一句人话 */
  label: string;
  /** 状态会变时的 tooltip 文案（如复制成功后的「已复制」）；aria-label 仍用 label */
  tooltipLabel?: string;
  /**
   * 固定深底浅字、不随主题反转：压在媒体画面上的提示与图标用（普通卡片上仍自适应配色）。
   * 传了之后按钮本体也取媒体浮层浅字档，不再只改 tooltip。
   */
  tipDark?: boolean;
  /**
   * tip 自动收起的时长（毫秒）：悬停到这么久之后自己消失，指针不动也不再挂着；
   * 下次重新进入再亮。不传则指着多久挂多久。
   */
  tipDuration?: number;
  /** tip 由谁挂，默认 `hover`（本组件挂）；`none` 只渲染按钮，提示交给外层 */
  tooltip?: FreeIconActionTooltip;
  /** 语气：常规 / 主操作 / 危险 */
  tone?: FreeIconActionTone;
  /** 尺寸档，默认 `sm` */
  size?: FreeIconActionSize;
  /**
   * 悬浮档：压在内容上的常驻图标按钮（弹窗右下角的回到顶部这类），给玻璃底、描边与软影，
   * 免得透明图标和正文混在一起；不传则是 header / 表格那排透明图标按钮。
   */
  floating?: boolean;
  /** 禁用 */
  disabled?: boolean;
  /**
   * 指针离开后仍保持悬停外观：按钮还连着开着的就近弹层、仍是当前操作入口时用
   * （`IconPopoverButton` 在弹层打开期间给 true）。只复用悬停那一套颜色，不新增档位。
   */
  keepHover?: boolean;
  /** 显示 loading */
  loading?: boolean;
  /** 进行中状态标给读屏（如刷新按钮正在转圈），`aria-busy` */
  ariaBusy?: boolean;
  /** 附加 class，只补布局（如表格单元格里居中），不改颜色与形状 */
  className?: string;
  /** 点击；需要吞掉冒泡时在调用方 `event.stopPropagation()` */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  /**
   * 透传到底下的 `ActionIcon`：外层要把这颗按钮当锚点（`Popover.Target` 之类会 cloneElement
   * 注入 ref 的位置）时才用得上，业务侧不需要自己传。
   */
  ref?: Ref<HTMLButtonElement>;
};
