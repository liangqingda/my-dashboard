/**
 * 全站勾选项：一个标记（复选框 / 单选框）+ 一行文字，整项（含文字旁边的空白）都可点 / 可 hover。
 *
 * 复选框与单选框是**同一种对象的两档**，不是两个组件：它们的方框尺寸、与文字的间距、文字排版、
 * 悬停底与可点区完全一样，拆成两份迟早各自漂。要哪一种由 `control` 给。
 *
 * 两种形态：
 * - **带标签**（`label`）：一词标签 + 自带 4px / 8px 内边距当热区、圆角与悬停浅底，整项都是一个按钮；
 *   细节挤不进一行时交给 `hint`（hover 的 tooltip），不另占一行小字。
 * - **裸标记**（不给 `label`）：只剩那个方框 / 圆点，热区与悬停底归它所在的可点行
 *   （如筛选面板的分类行），这里不自带内边距，免得和行的热区套成两层。
 *
 * 两处几何由这里锁死，别处不要各自调：
 * - 方框与文字之间 **6px**——组件库按 `--label-offset-start` 给 12px，紧凑的一词标签里散得像两截；
 * - 纵向对齐在 Mantine 的 body（排方框与文字的那个 flex 容器）上兜住——root 只是外层可点壳，
 *   不是对齐容器，组件库默认按顶部对齐，label 盒比方框高时方框会偏上一截。
 *
 * 语义归调用方：它不解释「这一项意味着什么」。放进 `Checkbox.Group` / `Radio.Group` 时勾选由组接管
 * （传 `value`），独立使用时由调用方传 `checked` / `onChange`。
 */

import type { ChangeEvent } from 'react';
import { Checkbox, Radio, Tooltip } from '@mantine/core';

import type { FreeChoiceProps } from './types';

import styles from './index.scss';

/** 带标签时的 classNames：整项热区、文字排版与对齐 */
const CHIP_CLASS_NAMES = {
  body: styles.body,
  label: styles.label,
  root: styles.root,
};

/** 裸标记只借一份纵向对齐，不套热区（热区归所在行） */
const BARE_CLASS_NAMES = { body: styles.body };

/**
 * 本组件没有内部状态；勾选态一律由外部（调用方或所在的组）给。
 *
 * @param props 控件类型、文案与勾选态，见 `FreeChoiceProps`
 */
const FreeChoice = ({
  checked,
  control,
  disabled = false,
  hint,
  indeterminate = false,
  label,
  onChange,
  readOnly = false,
  value,
}: FreeChoiceProps) => {
  const classNames = label ? CHIP_CLASS_NAMES : BARE_CLASS_NAMES;

  const handleChange =
    onChange === undefined
      ? undefined
      : (event: ChangeEvent<HTMLInputElement>) =>
          onChange(event.currentTarget.checked);

  const mark =
    control === 'checkbox' ? (
      <Checkbox
        checked={checked}
        classNames={classNames}
        disabled={disabled}
        indeterminate={indeterminate}
        label={label}
        onChange={handleChange}
        readOnly={readOnly}
        size="xs"
        value={value}
      />
    ) : (
      <Radio
        checked={checked}
        classNames={classNames}
        disabled={disabled}
        label={label}
        onChange={handleChange}
        readOnly={readOnly}
        size="xs"
        value={value}
      />
    );

  return hint === undefined || !label ? (
    mark
  ) : (
    <Tooltip
      label={hint}
      multiline
      openDelay={200}
      position="top"
      w={250}
      withArrow
    >
      {mark}
    </Tooltip>
  );
};

export default FreeChoice;
