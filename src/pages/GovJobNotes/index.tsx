import { useCallback, useEffect, useMemo, useState } from 'react';
import { UnstyledButton } from '@mantine/core';

import FilterButton from '@/components/buttons/FilterButton';
import CollectionGrid from '@/components/panels/CollectionGrid';
import { TRAIL_QUERY_PARAM } from '@/components/panels/CollectionGrid/constants';
import { useTrailWithUrl } from '@/components/panels/CollectionGrid/hooks/useTrailUrl';
import type { CollectionEntry } from '@/components/panels/CollectionGrid/types';
import { groupUniverseOf } from '@/components/panels/CollectionGrid/utils/group-universe';
import CollectionShell from '@/components/panels/CollectionShell';
import { useGroupedPreference } from '@/hooks/useGroupedPreference';
import { useNotesViewMode } from '@/hooks/useNotesViewMode';
import { useTableSort } from '@/hooks/useTableSort';
import { useUrlFilterParam } from '@/hooks/useUrlFilterParam';
import { useNoteReferenceStack } from '@/hooks/useNoteReferenceStack';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { cx } from '@/utils/cx';
import { getErrorMessage } from '@/utils/error';
import { KEY_LIST_PARAM_CODEC } from '@/utils/filter-query';
import { isoMs } from '@/utils/group-recency';
import { onPageRefresh } from '@/utils/page-refresh';

import NotePreviewModal from './NotePreviewModal';
import NotesBoard from './NotesBoard';
import NotesFilter from './NotesFilter';
import NotesSettings from './NotesSettings';
import NotesTable from './NotesTable';
import {
  DEFAULT_SORT,
  GROUPED_STORAGE_KEY,
  GROUP_COLLAPSE_STORAGE_KEY,
  KIND_PARAM,
  SORT_DEFAULTS,
  TRAIL_STORAGE_KEY,
  VIEW_MODES,
  VIEW_MODE_STORAGE_KEY,
} from './constants';
import { MISSING_BODY, useActiveNote } from './hooks/useActiveNote';
import { useGovJobNotes } from './hooks/useGovJobNotes';
import { useNotesFilter } from './hooks/useNotesFilter';
import type { GovJobItem, GovJobKind } from './types';
import { buildGovJobGridTree } from './utils/grid';
import { readNoteCache, writeNoteCache } from './utils/note-cache';
import { fetchGovJobNote } from './utils/notes-api';
import {
  buildCategoryMaps,
  buildColumns,
  buildRows,
  KIND_BADGE_COLORS,
  KIND_LABELS,
  sortItems,
  updatedLabel,
} from './utils/notes';

import styles from './index.scss';

/**
 * 公考页：把 learn-gov-job 的知识点笔记、错题与练习记录放在同一页看。
 *
 * 看板按科目分列、表格平铺、网格按分类逐层翻，三档共用同一份筛选与排序。筛选分两处：
 * 标题栏筛选按钮里是关键词、复习状态与分类（进地址栏 query）；类型不在面板里，
 * 由标题右侧指标点「知识点 / 错题 / 练习记录」多选，再点一次取消。两处条件叠加生效。
 * 预览只读——正文、复习排期与掌握状态都由数据仓库自己的脚本写，这一页不提供写入口。
 */
const GovJobNotes = () => {
  const { items, categories, loading, error, refresh, reload } = useGovJobNotes();

  // 页面标题栏的「刷新当前页面」：重新读取快照
  useEffect(() => onPageRefresh(reload), [reload]);

  /** 分类键 → 标题 / 图标 / 列顺序 */
  const maps = useMemo(() => buildCategoryMaps(categories), [categories]);

  /** 筛选面板的条件（关键词 / 下次复习 / 分类）：条件记在地址栏 query 里 */
  const notesFilter = useNotesFilter(maps);
  const [notesFilterOpen, setNotesFilterOpen] = useState(false);
  /** 筛选动作本身是稳定的：单独取出来，避免筛选对象一变就整页重排 */
  const applyFilter = notesFilter.apply;

  /** 标题栏指标当筛选：类型可多选（进地址栏 `k`），空 = 全部 */
  const [kindFilters, setKindFilters] = useUrlFilterParam<string[]>(
    KIND_PARAM,
    KEY_LIST_PARAM_CODEC,
  );
  const filtering = notesFilter.active || kindFilters.length > 0;

  /** 展示形式：看板 / 表格 / 文件夹网格，偏好记在 localStorage */
  const viewMode = useNotesViewMode(VIEW_MODE_STORAGE_KEY, VIEW_MODES);
  /** 网格是否按条目类型分组成段：偏好记在 localStorage，默认分组（看板 / 表格不分段） */
  const grouping = useGroupedPreference(GROUPED_STORAGE_KEY);
  /** 网格分组段的全集：按全部条目算哪几类还在（文件夹段一并算上）；条目还没读到给空数组，这时不清 */
  const groupKeyUniverse = useMemo(
    () => groupUniverseOf(items, (item) => item.kind),
    [items],
  );
  /** 列表设置弹层的开合 */
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** 表格排序：默认更新时间倒序；点同列反转、换列用该列自然默认 */
  const { sort, sortBy } = useTableSort(DEFAULT_SORT, SORT_DEFAULTS);

  /** 当前筛选后真正参与展示的条目：按表头排序，看板、表格与翻篇都用这一份 */
  const visibleItems = useMemo(() => {
    const kept = applyFilter(items).filter(
      (item) => kindFilters.length === 0 || kindFilters.includes(item.kind),
    );

    return sortItems(kept, sort, maps);
  }, [applyFilter, items, kindFilters, maps, sort]);

  /** 看板只留选中分类的那几列：缺参数时全选，一个没勾就没有列 */
  const boardCategories = useMemo(() => {
    const selected = new Set(notesFilter.categoryKeys);

    return categories.filter((category) => selected.has(category.key));
  }, [categories, notesFilter.categoryKeys]);

  const columns = useMemo(
    () => buildColumns(visibleItems, boardCategories),
    [boardCategories, visibleItems],
  );

  /**
   * 网格视图的文件夹树：根 → 分类 → 条目。
   * 文件夹与条目顺序直接用看板那一份 `columns`，同一个科目在两档里对得上。
   */
  const gridTree = useMemo(() => buildGovJobGridTree(columns), [columns]);
  /** 网格下钻状态：当前打开到哪一层，路径条与翻篇作用域都读它；层级同步到地址栏 `path` */
  const gridTrail = useTrailWithUrl(gridTree, TRAIL_QUERY_PARAM, TRAIL_STORAGE_KEY);

  /** 表格行：只列当前这一层，按当前排序排好 */
  const rows = useMemo(
    () => buildRows(gridTrail.node.entries, maps),
    [gridTrail.node.entries, maps],
  );

  /** 打开的条目、正文与翻篇：只留在内存里，双链引用层压到栈上；翻篇与列表同源 pageItems */
  const activeNote = useActiveNote({ items: gridTrail.node.entries, fallback: visibleItems });

  /**
   * 预览翻篇、计数与文件列表的范围：只在当前这一篇所在的那一列 / 文件夹里走，
   * 不跨分类铺开。看板按这一篇所在的那一列，网格与表格按当前文件夹里的条目。
   * 这一份同时是文件列表、翻篇与计数的范围，三者严格同源。
   */
  const pageItems = useMemo(() => {
    const scope = gridTrail.node.entries;

    if (viewMode.view !== 'board' || activeNote.active === null) {
      return scope;
    }

    return columns.find((column) =>
      column.items.some((item) => item.name === activeNote.active?.name),
    )?.items ?? scope;
  }, [activeNote.active, columns, gridTrail.node.entries, viewMode.view]);

  /** 翻篇函数按同源 pageItems 重算：与文件列表、计数同一份，看板时落到当前篇所在那一列 */
  const pageStep = activeNote.makeStep(pageItems);

  /**
   * 正文双链点开的引用层栈：一层层叠在主预览之上，关栈顶回到上一层；
   * 主预览关闭时整份栈一并清掉，不留下悬空的引用层。
   */
  const referenceStack = useNoteReferenceStack<GovJobItem, string>({
    identify: (item) => item.name,
    readCache: (item) => readNoteCache(item.name),
    writeCache: (item, body) => writeNoteCache(item.name, body),
    fetchBody: async (item) => (await fetchGovJobNote(item.name)) ?? MISSING_BODY,
    toContent: (body) => body,
    failureContent: (_item, error) =>
      `> 读取失败：${getErrorMessage(error, '读取笔记正文失败')}`,
  });

  /** 正文双链按名命中后压栈打开：引用层回调只拿得到笔记名，在这里找回记录 */
  const openReferenceByName = (name: string) => {
    const target = items.find((item) => item.name === name);

    if (target !== undefined) {
      referenceStack.open(target);
    }
  };

  /** 列表加载态：数据还没到，先按首屏骨架对待，别铺空列表 */
  const listLoading = loading;

  const position =
    activeNote.active === null
      ? undefined
      : {
          index: pageItems.findIndex(
            (item) => item.name === activeNote.active?.name,
          ) + 1,
          total: pageItems.length,
        };

  /** 类型筛选可多选：点一下加入、再点一次退出，全部退出即恢复不限 */
  const toggleKind = useCallback(
    (kind: GovJobKind) =>
      setKindFilters(
        kindFilters.includes(kind)
          ? kindFilters.filter((item) => item !== kind)
          : [...kindFilters, kind],
      ),
    [kindFilters, setKindFilters],
  );

  /**
   * 网格里这一层的条目：名称 + 更新时间，末行跟着一句类型（知识点 / 错题 / 练习记录）；
   * 分组展示时按类型切段，段序按段内最新更新倒序
   */
  const gridEntries = useMemo<CollectionEntry[]>(
    () =>
      gridTrail.node.entries.map((item) => ({
        airdrop: { name: item.name, source: 'gov-job' },
        group: { key: item.kind, label: KIND_LABELS[item.kind] },
        tag: {
          label: KIND_LABELS[item.kind],
          color: KIND_BADGE_COLORS[item.kind],
        },
        key: item.name,
        meta: updatedLabel(item.updatedAt) || undefined,
        title: item.title,
        updatedMs: isoMs(item.updatedAt),
      })),
    [gridTrail.node.entries],
  );

  /** 网格里点开一条：键 → 条目，再走与看板 / 表格同一套打开逻辑 */
  const openGridItem = (key: string) => {
    const item = gridTrail.node.entries.find((entry) => entry.name === key);

    if (item !== undefined) {
      activeNote.open(item.name);
    }
  };

  /** 网格空态：筛过没有与这一层本来就没有，说法分开 */
  const gridEmpty = filtering
    ? {
        description: '换个关键词或放宽分类 / 类型条件再试',
        message: '没有符合当前筛选条件的条目',
      }
    : { message: '这里还没有条目' };

  /**
   * 标题栏指标：条数与筛选无关（始终按全部数据算），点整条即切换筛选。
   * 只有三个类型——「到期」这种与复习排期相关的条件留在筛选面板的「复习状态」里，不在标题栏重复一遍。
   */
  const stats = useMemo(() => {
    const noteCount = items.filter((item) => item.kind === 'note').length;
    const errorCount = items.filter((item) => item.kind === 'error').length;
    const practiceCount = items.filter(
      (item) => item.kind === 'practice',
    ).length;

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
    ];
  }, [items, kindFilters, toggleKind]);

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
            {/* 列表设置：视图形态（看板 / 表格 / 网格），与另外三个笔记页同一套面板 */}
            <NotesSettings
              grouped={grouping.grouped}
              onGroupedChange={grouping.setGrouped}
              onOpenChange={setSettingsOpen}
              onViewChange={viewMode.setView}
              opened={settingsOpen}
              view={viewMode.view}
            />
          </>
        }
        fill
        onNavigateParent={
          viewMode.view !== 'board' && gridTrail.canGoUp
            ? gridTrail.goToParent
            : undefined
        }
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
          <div
            className={cx(
              styles.pane,
              viewMode.view !== 'board' && styles.hiddenPane,
            )}
          >
            <NotesBoard
              columns={columns}
              error={error}
              filtered={filtering}
              loading={listLoading}
              onOpen={activeNote.open}
            />
          </div>
        ) : null}

        {viewMode.mounted.table ? (
          <div
            className={cx(
              styles.pane,
              viewMode.view !== 'table' && styles.hiddenPane,
            )}
          >
            <CollectionShell trail={gridTrail.trail}>
              <NotesTable
                countUnit="条"
                filtered={filtering}
                folders={gridTrail.node.folders}
                loading={listLoading}
                onOpen={activeNote.open}
                onOpenFolder={gridTrail.openFolder}
                onSort={sortBy}
                rows={rows}
                sort={sort}
              />
            </CollectionShell>
          </div>
        ) : null}

        {viewMode.mounted.grid ? (
          <div
            className={cx(styles.pane, viewMode.view !== 'grid' && styles.hiddenPane)}
          >
            <CollectionGrid
              collapseStorageKey={GROUP_COLLAPSE_STORAGE_KEY}
              countUnit="条"
              empty={gridEmpty}
              entries={gridEntries}
              folders={gridTrail.node.folders}
              groupKeyUniverse={groupKeyUniverse}
              grouped={grouping.grouped}
              loading={listLoading}
              onOpenEntry={openGridItem}
              onOpenFolder={gridTrail.openFolder}
              trail={gridTrail.trail}
            />
          </div>
        ) : null}
      </MenuContentLayout>

      <NotePreviewModal
        active={activeNote.active}
        body={activeNote.content}
        items={pageItems}
        linkItems={items}
        loading={activeNote.loading}
        onClose={() => {
          activeNote.close();
          referenceStack.closeAll();
        }}
        onNext={pageItems.length > 1 ? () => pageStep(1) : null}
        onOpen={activeNote.open}
        onOpenNote={openReferenceByName}
        onPrevious={pageItems.length > 1 ? () => pageStep(-1) : null}
        onRefresh={activeNote.refresh}
        opened={activeNote.active !== null}
        position={position}
        trailKeys={gridTrail.actualKeys}
      />

      {/* 双链引用层栈：一层层叠在主预览之上，返回箭头收起栈顶这一层，底下各篇保留 */}
      {referenceStack.entries.map((entry) => (
        <NotePreviewModal
          active={entry.record}
          back={{ label: '返回上一篇', onClick: referenceStack.closeTop }}
          body={entry.body}
          items={pageItems}
          key={entry.record.name}
          linkItems={items}
          loading={entry.loading}
          onClose={referenceStack.closeTop}
          onNext={null}
          onOpen={activeNote.open}
          onOpenNote={openReferenceByName}
          onPrevious={null}
          onRefresh={referenceStack.refreshTop}
          opened
          position={undefined}
          standalone
        />
      ))}
    </>
  );
};

export default GovJobNotes;
