/**
 * 多选筛选清单：顶部一行「全部…」，下面按顺序铺选项（可带父组）。
 *
 * 全选行的三态只有这一处实现：全勾 = 勾上，勾一部分 = 半选，一个都没勾 = 不勾；
 * 某个筛选把「空」当作「不限」时传 `emptyMeansAll`，全选行照旧勾上、子项保持不勾。
 * 页面只给选项、已选键与改动回调，不再各自算 `allSelected / partiallySelected`。
 */

import { Fragment, useMemo, useState } from 'react';
import { Divider, Group, Stack, UnstyledButton } from '@mantine/core';
import { IconChevronDown } from '@tabler/icons-react';

import FreeChoice from '@/components/fields/FreeChoice';
import { cx } from '@/utils/cx';

import type { CheckListItem, FreeCheckListProps } from './types';
import {
  checkListState,
  checkListSummary,
  collapseAllSelected,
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
  collapsible = false,
  defaultCollapsed = false,
}: FreeCheckListProps<T>) {
  const keys = useMemo(() => collectCheckKeys(entries), [entries]);
  /** 可折叠清单默认是否收起：只在首次挂载时取一次，之后由用户点箭头控制 */
  const [expanded, setExpanded] = useState(!defaultCollapsed);

  /**
   * 「空 = 不限」时勾满一律收成空数组：全选只保留「『全部』勾着、子项不勾」一种画法，
   * 旧存储里存下的显式全量键也在这里兼容掉。
   */
  const current = useMemo(
    () =>
      emptyMeansAll ? collapseAllSelected(keys, selected) : selected,
    [emptyMeansAll, keys, selected],
  );

  const { allSelected, partiallySelected } = checkListState(
    keys,
    current,
    emptyMeansAll,
  );
  const chosen = new Set(current);

  /** 回写前同样归并：勾满不落成全量键，避免「全部 + 子项全勾」并存 */
  const emit = (next: T[]) => {
    onChange(emptyMeansAll ? collapseAllSelected(keys, next) : next);
  };

  /** 点某一项：勾 / 取消它 */
  const pick = (key: T) => emit(selectionAfterToggle(current, key));

  /** 点父组：组内全勾就整组清空，否则把组内子项全部勾上 */
  const pickGroup = (items: CheckListItem<T>[]) => {
    const childKeys = items.map((item) => item.key);
    const allChecked = childKeys.every((key) => chosen.has(key));

    emit(
      allChecked
        ? current.filter((key) => !childKeys.includes(key))
        : [...new Set([...current, ...childKeys])],
    );
  };

  /** 点「全部」：全选 / 清空（勾满时的归并由 `emit` 处理） */
  const pickAll = () =>
    emit(selectionAfterToggleAll(keys, current, emptyMeansAll));

  /** 收起时一行摘要：勾满就是「全部」，勾了一部分报数量，一个没勾是「未选」 */
  const selectedCount = keys.filter((key) => chosen.has(key)).length;
  const summary = checkListSummary(allSelected, selectedCount);
  const showingEntries = !collapsible || expanded;

  return (
    <Stack gap={2}>
      {collapsible ? (
        <div className={styles.header}>
          {/* 整行（勾选框 + 文案 + 状态摘要）是一个按钮：收起时点它展开，
              展开后点它仍是全选 / 清空 */}
          <UnstyledButton
            className={cx(styles.row, styles.headerMain)}
            onClick={() => {
              if (!expanded) {
                setExpanded(true);

                return;
              }

              pickAll();
            }}
          >
            <Group gap="xs" wrap="nowrap">
              <FreeChoice
                checked={allSelected}
                control="checkbox"
                indeterminate={partiallySelected}
                readOnly
              />
              <span>{allLabel}</span>
            </Group>

            <span className={styles.summary}>{summary}</span>
          </UnstyledButton>

          <UnstyledButton
            aria-expanded={expanded}
            aria-label={expanded ? `收起${allLabel}` : `展开${allLabel}`}
            className={styles.disclosure}
            onClick={() => setExpanded((value) => !value)}
          >
            <IconChevronDown
              className={cx(styles.chevron, expanded && styles.chevronOpen)}
              size={14}
              stroke={1.8}
            />
          </UnstyledButton>
        </div>
      ) : (
        <CheckRow
          checked={allSelected}
          indeterminate={partiallySelected}
          label={allLabel}
          onPick={pickAll}
        />
      )}

      {showingEntries ? (
        <>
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
                icon={entry.icon}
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
        </>
      ) : null}
    </Stack>
  );
}

export default FreeCheckList;
