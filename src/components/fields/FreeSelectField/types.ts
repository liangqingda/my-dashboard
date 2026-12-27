import type { SelectProps } from '@mantine/core';

/**
 * 弹层面板里的「字段组」：标题 + 下拉。
 *
 * 只接展示与回传，选了什么、值怎么编解码都归调用方。
 */
export type FreeSelectFieldProps = {
  /** 字段标题（如「筛选范围」「时间范围」） */
  label: string;
  /** 下拉选项：只放档名 */
  data: SelectProps['data'];
  /** 当前取值 */
  value: string;
  /** 选了一档；取消选择已由组件挡掉，这里不会拿到 null */
  onChange: (value: string) => void;
  /** 置灰不可点：上一档行为没用到这个口径时，范围选择不该露出来 */
  disabled?: boolean;
  /** 置灰时补一句为什么不可点（hover 提示） */
  hint?: string;
};
