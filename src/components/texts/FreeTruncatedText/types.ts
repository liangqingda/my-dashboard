/**
 * 省略文本的契约：文案 / 富内容 + 交互与 tip 位置，省略与是否需要 tip 由组件自己判断。
 */

import type { FloatingPosition } from '@mantine/core';
import type { ReactNode } from 'react';

/** 省略位置：`middle` 头部与尾部都保留、中间省略（默认）；`end` 尾部省略 */
export type TruncationEllipsis = 'end' | 'middle';

/** 两档共用的外观与交互 props */
type BaseTruncatedTextProps = {
  /** 文本样式（字号、颜色、缩进等）；省略号与 tip 由组件负责，不要自己再写 overflow / ellipsis */
  className?: string;
  /** 禁用：按钮不响应点击，也不弹 tip（如编辑态） */
  disabled?: boolean;
  /** 夹在一行文字里时用 inline-block；默认整块占满容器宽度 */
  inline?: boolean;
  /** 传入后渲染成 button（可点击的条目）；不传则是普通 span */
  onClick?: () => void;
  /** tip 出现方向，默认 right（正右侧）；贴边或被遮挡的场景按需改成 top 等 */
  position?: FloatingPosition;
  /** 最多保留的行数，默认 1；正整数，多行时按高度判断是否被截断 */
  lines?: number;
  /**
   * 省略位置，默认 `middle`（保留头部与尾部，省略号落在最后一行的水平中间）；
   * 宽度会在静止状态下变的位置（可拖列宽、hover 让列变宽）传 `end` 走尾部省略
   */
  ellipsis?: TruncationEllipsis;
  /** tip 固定深底浅字、不随主题反转：压在媒体画面上的提示用 */
  tipDark?: boolean;
  /**
   * tip 正文（原文 / 富内容）下方附加的一块内容（如子标题清单）。
   * 传了它时即使标题本身没被截断，也会因为要展示这一块而弹 tip；不传则维持「截断才弹」。
   */
  tipExtra?: ReactNode;
  /**
   * 附加块是否满足弹出条件：默认 `tipExtra` 存在就弹；只有在某条业务条件成立时
   * （如分组处于收起态，子标题清单才需要从浮层看）才传这个函数，返回 false 时
   * 附加块不参与「该不该弹 tip」的判定，tip 只在文案被截断时出现。
   */
  tipExtraVisible?: boolean;
};

/**
 * 文本档（默认）：`text` 给纯字符串，middle 拼法 / 行数 / tip 全按它算。
 * 富内容档：`children` 给节点（行内代码 / 链接这类），单行走尾部省略、`lines={2}` 走两行 clamp，
 * display 与 tip 都是原样节点，不做中间拼法、不比对原文。
 */
export type FreeTruncatedTextProps = BaseTruncatedTextProps &
  (
    | { text: string; children?: never }
    | { text?: undefined; children: ReactNode }
  );
