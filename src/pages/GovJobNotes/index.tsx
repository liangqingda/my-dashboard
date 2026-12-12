import { useEffect, useMemo, useState } from 'react';
import { MultiSelect, UnstyledButton } from '@mantine/core';
import { IconLayoutGrid, IconLayoutList } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import FreeSearchInput from '@/components/fields/FreeSearchInput';
import { useNotesViewMode } from '@/hooks/useNotesViewMode';
import { useTableSort } from '@/hooks/useTableSort';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { cx } from '@/utils/cx';
import { onPageRefresh } from '@/utils/page-refresh';

import NotePreviewModal from './NotePreviewModal';
import NotesBoard from './NotesBoard';
import NotesTable from './NotesTable';
import { DEFAULT_SORT, SORT_DEFAULTS, VIEW_MODE_STORAGE_KEY } from './constants';
import { useActiveNote } from './hooks/useActiveNote';
import { useGovJobNotes } from './hooks/useGovJobNotes';
import { useListFilter } from './hooks/useListFilter';
import type { GovJobKind } from './types';
import {
  buildCategoryMaps,
  buildColumns,
  countDue,
  filterItems,
  isDue,
  buildRows,
  sortItems,
} from './utils/notes';

import styles from './index.scss';

/**
 * 公考页：把 learn-gov-job 的知识点笔记、错题与练习记录放在同一页看。
 *
 * 看板按科目分列、表格平铺，两者共用同一份筛选与排序。筛选分两处：内容区顶部一行
 * 搜索框与分类多选（这两项记 localStorage）；标题右侧指标点「知识点 / 错题 / 练习记录」
 * 可多选（选几个看几种）、点「到期」只看已过期与今天到期的条目，再点一次取消。
 * 两处条件叠加生效。预览只读——正文、复习排期与掌握状态都由数据仓库自己的脚本写，
 * 这一页不提供写入口。
 */
const GovJobNotes = () => {
  const { items, categories, loading, error, refresh, reload } = useGovJobNotes();

  // 页面标题栏的「刷新当前页面」：重新读取快照
  useEffect(() => onPageRefresh(reload), [reload]);

  /** 分类键 → 标题 / 图标 / 列顺序 */
  const maps = useMemo(() => buildCategoryMaps(categories), [categories]);

  /** 关键词与分类：记 localStorage，回来还按上次的条件 */
  const listFilter = useListFilter();

  /** 标题栏指标当筛选：类型可多选（空 = 全部），到期是开关，两者可叠加 */
  const [kindFilters, setKindFilters] = useState<GovJobKind[]>([]);
  const [dueOnly, setDueOnly] = useState(false);
  const filtering =
    listFilter.keyword.trim() !== '' ||
    listFilter.categoryKeys.length > 0 ||
    kindFilters.length > 0 ||
    dueOnly;

  /** 展示形式：看板 / 表格，偏好记在 localStorage */
  const viewMode = useNotesViewMode(VIEW_MODE_STORAGE_KEY);
  /** 表格排序：默认更新时间倒序；点同列反转、换列用该列自然默认 */
  const { sort, sortBy } = useTableSort(DEFAULT_SORT, SORT_DEFAULTS);

  /** 当前筛选后真正参与展示的条目：按表头排序，看板、表格与翻篇都用这一份 */
  const visibleItems = useMemo(() => {
    const matched = filterItems(
      items,
      {
        categoryKeys: listFilter.categoryKeys,
        keyword: listFilter.keyword,
      },
      maps,
    );
    const kept = matched.filter(
      (item) =>
        (kindFilters.length === 0 || kindFilters.includes(item.kind)) &&
        (!dueOnly || isDue(item)),
    );

    return sortItems(kept, sort, maps);
  }, [
    dueOnly,
    items,
    kindFilters,
    listFilter.categoryKeys,
    listFilter.keyword,
    maps,
    sort,
  ]);

  const columns = useMemo(
    () => buildColumns(visibleItems, categories),
    [categories, visibleItems],
  );
  const rows = useMemo(() => buildRows(visibleItems, maps), [maps, visibleItems]);

  /** 打开的条目、正文与翻篇 */
  const activeNote = useActiveNote(visibleItems);

  const position =
    activeNote.active === null
      ? undefined
      : {
          index: visibleItems.findIndex(
            (item) => item.name === activeNote.active?.name,
          ) + 1,
          total: visibleItems.length,
        };

  /** 清空全部筛选：关键词、分类、类型、到期一起复位 */
  const resetFilter = () => {
    listFilter.reset();
    setKindFilters([]);
    setDueOnly(false);
  };

  /** 类型筛选可多选：点一下加入、再点一次退出，全部退出即恢复不限 */
  const toggleKind = (kind: GovJobKind) =>
    setKindFilters((current) =>
      current.includes(kind)
        ? current.filter((item) => item !== kind)
        : [...current, kind],
    );

  /**
   * 标题栏指标：条数与筛选无关（始终按全部数据算），点整条即切换筛选。
   * 到期口径是已过期 + 今天到期，与列表里的「到期」一致。
   */
  const stats = useMemo(() => {
    const noteCount = items.filter((item) => item.kind === 'note').length;
    const errorCount = items.filter((item) => item.kind === 'error').length;
    const practiceCount = items.filter(
      (item) => item.kind === 'practice',
    ).length;
    const due = countDue(items);

    return [
      {
        active: kindFilters.includes('note'),
        hint: '点击叠加「只看知识点」，再点取消；可与其他类型同时选',
        label: '知识点',
        onToggle: () => toggleKind('note'),
        value: `${noteCount} 篇`,
      },
      {
        active: kindFilters.includes('error'),
        hint: '点击叠加「只看错题」，再点取消；可与其他类型同时选',
        label: '错题',
        onToggle: () => toggleKind('error'),
        value: `${errorCount} 道`,
      },
      ...(practiceCount > 0
        ? [
            {
              active: kindFilters.includes('practice'),
              hint: '点击叠加「只看练习记录」，再点取消；可与其他类型同时选',
              label: '练习记录',
              onToggle: () => toggleKind('practice'),
              value: `${practiceCount} 份`,
            },
          ]
        : []),
      {
        active: dueOnly,
        hint: '点击只看已过期与今天到期，再点一次恢复全部',
        label: '到期',
        onToggle: () => setDueOnly((current) => !current),
        tone: due > 0 ? ('danger' as const) : ('normal' as const),
        value: `${due} 条`,
      },
    ];
  }, [dueOnly, items, kindFilters]);

  /** 分类多选的选项：图标 + 标题都来自数据仓库的 categories.json */
  const categoryOptions = useMemo(
    () =>
      categories.map((category) => ({
        label: `${category.icon} ${category.name}`,
        value: category.key,
      })),
    [categories],
  );

  return (
    <>
      <MenuContentLayout
        actions={
          <FreeIconAction
            label={
              viewMode.isBoardView ? '切换为表格形式' : '切换为分列看板'
            }
            onClick={viewMode.toggle}
          >
            {viewMode.isBoardView ? (
              <IconLayoutGrid size={16} stroke={1.9} />
            ) : (
              <IconLayoutList size={16} stroke={1.9} />
            )}
          </FreeIconAction>
        }
        fill
        stats={stats}
        title="公考"
      >
        {error !== null ? (
          <div className={styles.errorBar}>
            <span className={styles.errorText}>{error}</span>
            <UnstyledButton
              className={styles.retry}
              onClick={refresh}
              type="button"
            >
              重新读取
            </UnstyledButton>
          </div>
        ) : null}

        {/* 列表筛选：关键词与分类常驻一行，类型 / 到期在标题指标上点 */}
        <div className={styles.toolbar}>
          <FreeSearchInput
            ariaLabel="搜索公考笔记"
            onChange={listFilter.setKeyword}
            placeholder="搜索标题、摘要、标签或分类"
            value={listFilter.keyword}
            width={240}
          />
          <MultiSelect
            aria-label="按分类筛选"
            clearable
            comboboxProps={{ withinPortal: false }}
            data={categoryOptions}
            onChange={listFilter.setCategoryKeys}
            placeholder="全部分类"
            size="xs"
            value={listFilter.categoryKeys}
            w={200}
          />
          {filtering ? (
            <UnstyledButton
              className={styles.reset}
              onClick={resetFilter}
              type="button"
            >
              清空筛选
            </UnstyledButton>
          ) : null}
        </div>

        {viewMode.mounted.board ? (
          <div className={cx(styles.pane, !viewMode.isBoardView && styles.hiddenPane)}>
            <NotesBoard
              columns={columns}
              error={error}
              filtered={filtering}
              loading={loading}
              onOpen={activeNote.open}
            />
          </div>
        ) : null}

        {viewMode.mounted.table ? (
          <div className={cx(styles.pane, viewMode.isBoardView && styles.hiddenPane)}>
            <NotesTable
              filtered={filtering}
              loading={loading}
              onOpen={activeNote.open}
              onSort={sortBy}
              rows={rows}
              sort={sort}
            />
          </div>
        ) : null}
      </MenuContentLayout>

      <NotePreviewModal
        active={activeNote.active}
        body={activeNote.content}
        items={visibleItems}
        loading={activeNote.loading}
        onClose={activeNote.close}
        onNext={visibleItems.length > 1 ? () => activeNote.step(1) : null}
        onOpen={activeNote.open}
        onPrevious={visibleItems.length > 1 ? () => activeNote.step(-1) : null}
        onRefresh={activeNote.refresh}
        opened={activeNote.active !== null}
        position={position}
      />
    </>
  );
};

export default GovJobNotes;
