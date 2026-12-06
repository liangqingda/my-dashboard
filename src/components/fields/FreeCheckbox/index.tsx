/**
 * 全站勾选项：一个方框 + 一行文字，整项（含文字旁边的空白）都是可点 / 可 hover 的区域。
 *
 * 锁的是「一个词 + 一个方框」这套外观与热区：`xs` 方框、13px 标签、4px / 8px 的内边距当可点区、
 * hover 与键盘落点共用一层浅底、子元素一律小手。方框与文字的纵向对齐在 Mantine 的 body
 * （排方框与文字的那个 flex 容器）上兜住——root 只是外层可点壳，不是对齐容器，
 * 组件库默认按顶部对齐，label 盒比方框高时方框会偏上一截。
 *
 * 语义归调用方：它不解释「这一项意味着什么」，挤不进一行的细节交给 `hint`（hover 的 tooltip），
 * 不另占一行小字。放进 `Checkbox.Group` 时勾选由组接管（传 `value`），
 * 独立使用时由调用方传 `checked` / `onChange`。
 */

import { Checkbox, Tooltip } from '@mantine/core';

import styles from './index.scss';

/** 稳定的 classNames 对象：每次渲染新建一份会让组件库重复算一遍样式 */
const CLASS_NAMES = {
  body: styles.body,
  label: styles.label,
  root: styles.root,
};

type FreeCheckboxProps = {
  /** 勾选态：独立使用（不在 `Checkbox.Group` 里）时由调用方持有 */
  checked?: boolean;
  /** 不可点（如正在提交）：不给 hover 底、不给小手 */
  disabled?: boolean;
  /** hover 时的一句话说明；不传就不挂 tooltip */
  hint?: string;
  /** 文案（一个词，不折行） */
  label: string;
  /** 勾选变化；在 `Checkbox.Group` 里时不传，由组接管 */
  onChange?: (checked: boolean) => void;
  /** 值：放在 `Checkbox.Group` 里由组接管勾选 */
  value?: string;
};

const FreeCheckbox = ({
  checked,
  disabled = false,
  hint,
  label,
  onChange,
  value,
}: FreeCheckboxProps) => {
  const box = (
    <Checkbox
      checked={checked}
      classNames={CLASS_NAMES}
      disabled={disabled}
      label={label}
      onChange={
        onChange === undefined
          ? undefined
          : (event) => onChange(event.currentTarget.checked)
      }
      size="xs"
      value={value}
    />
  );

  return hint === undefined ? (
    box
  ) : (
    <Tooltip
      label={hint}
      multiline
      openDelay={200}
      position="top"
      w={250}
      withArrow
    >
      {box}
    </Tooltip>
  );
};

export default FreeCheckbox;
