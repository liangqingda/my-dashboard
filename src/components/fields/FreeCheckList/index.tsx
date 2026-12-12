/**
 * 多选筛选清单：顶部一行「全部…」，下面按顺序铺选项（可带父组）。
 *
 * 全选行的三态只有这一处实现：全勾 = 勾上，勾一部分 = 半选，一个都没勾 = 不勾；
 * 某个筛选把「空」当作「不限」时传 `emptyMeansAll`，全选行照旧勾上、子项保持不勾。
 * 页面只给选项、已选键与改动回调，不再各自算 `allSelected / partiallySelected`。
 */

import { Fragment, useMemo } from 'react';
import { Divider, Group, Stack, UnstyledButton } from '@mantine/core';

import FreeChoice from '@/components/fields/FreeChoice';
import { cx } from '@/utils/cx';

import type { CheckListItem, FreeCheckListProps } from './types';
import {
  checkListState,
  collectCheckKeys,
  selectionAfterToggle,
  selectionAfterToggleAll,
} from './utils';

import styles from './index.scss';

/** 一条可点行：整行热区，勾选框只当指示位（readOnly），点的是整行 */
const CheckRow = ({
  checked,
  icon,
  indeterminate = false,
  label,
  nested = false,
  onPick,
}: {
  checked: boolean;
  icon?: string;
  indeterminate?: boolean;
  label: string;
  /** 父组下的子项：缩进一层 */
  nested?: boolean;
  onPick: () => void;
}) => (
  <UnstyledButton
    className={nested ? cx(styles.row, styles.childRow) : styles.row}
    onClick={onPick}
  >
    <Group gap="xs" wrap="nowrap">
      <FreeChoice
        checked={checked}
        control="checkbox"
        indeterminate={indeterminate}
        readOnly
      />
      <span>
        {icon ? `${icon} ` : ''}
        {label}
      </span>
    </Group>
  </UnstyledButton>
);

/**
 * 多选筛选清单。`entries` 里的平铺项与父组按数组顺序渲染；
 * 父组行本身三态，点它 = 组内子项全勾 / 全清。
 */
function FreeCheckList<T extends string>({
  entries,
  selected,
  onChange,
  allLabel,
  emptyMeansAll = false,
}: FreeCheckListProps<T>) {
  const keys = useMemo(() => collectCheckKeys(entries), [entries]);
  const { allSelected, partiallySelected } = checkListState(
    keys,
    selected,
    emptyMeansAll,
  );
  const chosen = new Set(selected);

  /** 点某一项：勾 / 取消它 */
  const pick = (key: T) => onChange(selectionAfterToggle(selected, key));

  /** 点父组：组内全勾就整组清空，否则把组内子项全部勾上 */
  const pickGroup = (items: CheckListItem<T>[]) => {
    const childKeys = items.map((item) => item.key);
    const allChecked = childKeys.every((key) => chosen.has(key));

    onChange(
      allChecked
        ? selected.filter((key) => !childKeys.includes(key))
        : [...new Set([...selected, ...childKeys])],
    );
  };

  return (
    <Stack gap={2}>
      <CheckRow
        checked={allSelected}
        indeterminate={partiallySelected}
        label={allLabel}
        onPick={() =>
          onChange(selectionAfterToggleAll(keys, selected, emptyMeansAll))
        }
      />

      <Divider my={4} size="xs" />

      {entries.map((entry) => {
        if (entry.kind === 'group') {
          const childKeys = entry.items.map((item) => item.key);
          const checkedCount = childKeys.filter((key) => chosen.has(key)).length;
          const groupChecked =
            checkedCount > 0 && checkedCount === childKeys.length;

          return (
            <Fragment key={entry.key}>
              <CheckRow
                checked={groupChecked}
                indeterminate={
                  checkedCount > 0 && checkedCount < childKeys.length
                }
                label={entry.label}
                onPick={() => pickGroup(entry.items)}
              />

              {entry.items.map((item) => (
                <CheckRow
                  checked={chosen.has(item.key)}
                  icon={item.icon}
                  key={item.key}
                  label={item.label}
                  nested
                  onPick={() => pick(item.key)}
                />
              ))}
            </Fragment>
          );
        }

        return (
          <CheckRow
            checked={chosen.has(entry.key)}
            icon={entry.icon}
            key={entry.key}
            label={entry.label}
            onPick={() => pick(entry.key)}
          />
        );
      })}
    </Stack>
  );
}

export default FreeCheckList;
