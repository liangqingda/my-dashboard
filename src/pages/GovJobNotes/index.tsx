import { useEffect, useMemo, useState } from 'react';
import { UnstyledButton } from '@mantine/core';
import { IconLayoutGrid, IconLayoutList } from '@tabler/icons-react';

import FilterButton from '@/components/buttons/FilterButton';
import FreeIconAction from '@/components/buttons/FreeIconAction';
import { useNotesViewMode } from '@/hooks/useNotesViewMode';
import { useTableSort } from '@/hooks/useTableSort';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { cx } from '@/utils/cx';
import { onPageRefresh } from '@/utils/page-refresh';

import NotePreviewModal from './NotePreviewModal';
import NotesBoard from './NotesBoard';
import NotesFilter from './NotesFilter';
import NotesTable from './NotesTable';
import { DEFAULT_SORT, SORT_DEFAULTS, VIEW_MODE_STORAGE_KEY } from './constants';
import { useActiveNote } from './hooks/useActiveNote';
import { useGovJobNotes } from './hooks/useGovJobNotes';
import { useNotesFilter } from './hooks/useNotesFilter';
import type { GovJobKind } from './types';
import {
  buildCategoryMaps,
  buildColumns,
  buildRows,
  countDue,
  isDue,
  sortItems,
} from './utils/notes';

import styles from './index.scss';

/**
 * 公考页：把 learn-gov-job 的知识点笔记、错题与练习记录放在同一页看。
 *
 * 看板按科目分列、表格平铺，两者共用同一份筛选与排序。筛选分两处：
 * 标题栏筛选按钮里是关键词、下次复习与分类（记 localStorage；类型不在这里）；
 * 标题右侧指标点「知识点 / 错题 / 练习记录」可多选、点「到期」只看已过期与今天到期，
 * 再点一次取消。两处条件叠加生效。预览只读——正文、复习排期与掌握状态都由数据仓库
 * 自己的脚本写，这一页不提供写入口。
 */
const GovJobNotes = () => {
  const { items, categories, loading, error, refresh, reload } = useGovJobNotes();

  // 页面标题栏的「刷新当前页面」：重新读取快照
  useEffect(() => onPageRefresh(reload), [reload]);

  /** 分类键 → 标题 / 图标 / 列顺序 */
  const maps = useMemo(() => buildCategoryMaps(categories), [categories]);

  /** 筛选面板的条件（关键词 / 下次复习 / 分类）：条件持久化在 hook 里 */
  const notesFilter = useNotesFilter(maps);
  const [notesFilterOpen, setNotesFilterOpen] = useState(false);
  /** 筛选动作本身是稳定的：单独取出来，避免筛选对象一变就整页重排 */
  const applyFilter = notesFilter.apply;

  /** 标题栏指标当筛选：类型可多选（空 = 全部），到期是开关，两者可叠加 */
  const [kindFilters, setKindFilters] = useState<GovJobKind[]>([]);
  const [dueOnly, setDueOnly] = useState(false);
  const filtering = notesFilter.active || kindFilters.length > 0 || dueOnly;

  /** 展示形式：看板 / 表格，偏好记在 localStorage */
  const viewMode = useNotesViewMode(VIEW_MODE_STORAGE_KEY);
  /** 表格排序：默认更新时间倒序；点同列反转、换列用该列自然默认 */
  const { sort, sortBy } = useTableSort(DEFAULT_SORT, SORT_DEFAULTS);

  /** 当前筛选后真正参与展示的条目：按表头排序，看板、表格与翻篇都用这一份 */
  const visibleItems = useMemo(() => {
    const kept = applyFilter(items).filter(
      (item) =>
        (kindFilters.length === 0 || kindFilters.includes(item.kind)) &&
        (!dueOnly || isDue(item)),
    );

    return sortItems(kept, sort, maps);
  }, [applyFilter, dueOnly, items, kindFilters, maps, sort]);

  /** 看板只留选中分类的那几列；面板没选分类就是全部列 */
  const boardCategories = useMemo(() => {
    if (notesFilter.categoryKeys.length === 0) {
      return categories;
    }

    const selected = new Set(notesFilter.categoryKeys);

    return categories.filter((category) => selected.has(category.key));
  }, [categories, notesFilter.categoryKeys]);

  const columns = useMemo(
    () => buildColumns(visibleItems, boardCategories),
    [boardCategories, visibleItems],
  );
  const rows = useMemo(() => buildRows(visibleItems, maps), [maps, visibleItems]);

  /** 打开的条目、正文与翻篇 */
  const activeNote = useActiveNote(visibleItems);
  /**
   * 正文双链点开的那一条：与英语 / 技术笔记同一套——单独一份取数状态，
   * 再叠一扇只读预览窗，底下那篇连同阅读位置都留着，返回只收掉这一层。
   */
  const referenceNote = useActiveNote(visibleItems);

  const position =
    activeNote.active === null
      ? undefined
      : {
          index: visibleItems.findIndex(
            (item) => item.name === activeNote.active?.name,
          ) + 1,
          total: visibleItems.length,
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
        label: '知识点',
        onToggle: () => toggleKind('note'),
        value: `${noteCount} 篇`,
      },
      {
        active: kindFilters.includes('error'),
        label: '错题',
        onToggle: () => toggleKind('error'),
        value: `${errorCount} 道`,
      },
      ...(practiceCount > 0
        ? [
            {
              active: kindFilters.includes('practice'),
              label: '练习记录',
              onToggle: () => toggleKind('practice'),
              value: `${practiceCount} 份`,
            },
          ]
        : []),
      {
        active: dueOnly,
        label: '到期',
        onToggle: () => setDueOnly((current) => !current),
        tone: due > 0 ? ('danger' as const) : ('normal' as const),
        value: `${due} 条`,
      },
    ];
  }, [dueOnly, items, kindFilters]);

  return (
    <>
      <MenuContentLayout
        actions={
          <>
            {/* 筛选图标：与英语笔记页同一颗；面板里已经没有类型，类型在标题指标上 */}
            <FilterButton
              active={notesFilter.active}
              label="筛选条目"
              maxHeight="min(72vh, 620px)"
              onChange={setNotesFilterOpen}
              opened={notesFilterOpen}
              shortcut="S"
              width={288}
            >
              <NotesFilter
                categories={categories}
                categoryKeys={notesFilter.categoryKeys}
                due={notesFilter.due}
                keyword={notesFilter.keyword}
                onCategoryKeysChange={notesFilter.setCategoryKeys}
                onDueChange={notesFilter.setDue}
                onKeywordChange={notesFilter.setKeyword}
                onReset={notesFilter.reset}
              />
            </FilterButton>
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
          </>
        }
        fill
        onToggleFilter={() => setNotesFilterOpen(!notesFilterOpen)}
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
        linkItems={items}
        loading={activeNote.loading}
        onClose={activeNote.close}
        onNext={visibleItems.length > 1 ? () => activeNote.step(1) : null}
        onOpen={activeNote.open}
        onOpenNote={referenceNote.open}
        onPrevious={visibleItems.length > 1 ? () => activeNote.step(-1) : null}
        onRefresh={activeNote.refresh}
        opened={activeNote.active !== null}
        position={position}
      />

      {/* 双链引用层：叠在主预览之上，返回箭头收起这一层，底下那篇保留 */}
      <NotePreviewModal
        active={referenceNote.active}
        back={{ label: '返回上一篇', onClick: referenceNote.close }}
        body={referenceNote.content}
        items={visibleItems}
        linkItems={items}
        loading={referenceNote.loading}
        onClose={referenceNote.close}
        onNext={null}
        onOpen={referenceNote.open}
        onPrevious={null}
        onRefresh={referenceNote.refresh}
        opened={referenceNote.active !== null}
        position={undefined}
        standalone
      />
    </>
  );
};

export default GovJobNotes;
