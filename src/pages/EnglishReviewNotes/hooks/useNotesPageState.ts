/**
 * 英语笔记页的状态编排：把列表取数、筛选、视图、排序、预览翻篇、
 * 预览最小化与置物架联动这几组 hook 接到一起，页面组件只做拼装。
 *
 * 这里只做组合与派生，不新增业务判定；各能力的口径仍归各自专属 hook
 * （见同目录其它文件与 `utils/`）。
 */

import { useCallback, useEffect, useMemo, useState } from 'react';

import { TRAIL_QUERY_PARAM } from '@/components/panels/CollectionGrid/constants';
import { useTrailWithUrl } from '@/components/panels/CollectionGrid/hooks/useTrailUrl';
import { useNoteShelf } from '@/shelf/hooks/useNoteShelf';
import { useGroupedPreference } from '@/hooks/useGroupedPreference';
import { useNotesViewMode } from '@/hooks/useNotesViewMode';
import { useTableSort } from '@/hooks/useTableSort';
import { getErrorMessage } from '@/utils/error';
import { groupRowsByTag, visibleGroupRows } from '@/utils/grouped-rows';
import { notify } from '@/utils/notify';
import { onPageRefresh } from '@/utils/page-refresh';
import { stepItem } from '@/utils/step-item';

import {
  DEFAULT_NOTE_SORT,
  GROUPED_STORAGE_KEY,
  MASTERED_GROUP_KEY,
  NOTES_STORAGE_SCOPE,
  NOTE_SORT_DEFAULTS,
  TRAIL_STORAGE_KEY,
  UNCATEGORIZED_CATEGORY,
  VIEW_MODES,
  VIEW_MODE_STORAGE_KEY,
} from '../constants';
import type { NoteSummary, UseNotesPageStateResult } from '../types';
import {
  getNoteRelativePath,
  groupNotesByCategory,
  pickLevelRows,
  rowTag,
  sortNoteRows,
  toNoteRows,
} from '../utils/notes';
import { buildCategoryPlan } from '../utils/category';
import { buildEnglishGridTree } from '../utils/grid';

import { useActiveNote } from './useActiveNote';
import { useEnglishNotes } from './useEnglishNotes';
import { useNotePreviewFilter } from './useNotePreviewFilter';
import { useNotesFilter } from './useNotesFilter';
import { useNotesGroupCollapse } from './useNotesGroupCollapse';
import { useReferenceStack } from './useReferenceStack';

/** 稳定的空数组：当前打开的篇在算同源范围之前先空着，双链与兜底开的篇由正文响应摘要兜底 */
const NO_NOTES: NoteSummary[] = [];

export const useNotesPageState = (): UseNotesPageStateResult => {
  const {
    categories,
    notes,
    loading,
    error,
    refresh,
    reload,
    applySummary,
    removeSummary,
  } = useEnglishNotes();

  /**
   * 归档把文件挪了位置（路径与分组归属都变），列表按名对不上这一篇：
   * 静默重取一次最简单，也不会有「旧路径的摘要留着」这种半新半旧的列表。
   * 重取失败只提示，不打扰刚做完的操作——页面上的刷新按钮还能再来一次。
   */
  const handleMastered = useCallback(() => {
    void reload().catch((error: unknown) => {
      notify({
        color: 'orange',
        message: getErrorMessage(error, '请手动刷新列表'),
        title: '归档成功，但列表刷新失败',
      });
    });
  }, [reload]);

  /** 当前打开的笔记与它的正文：取正文、翻篇、保存、刷新、删除、归档都在这个 hook 里；打开的那篇只留在内存里 */
  /** 当前打开的笔记与它的正文：取正文、翻篇、保存、刷新、删除、归档都在这个 hook 里；打开的那篇只留在内存里 */
  const activeNote = useActiveNote({
    notes: NO_NOTES,
    onDeleted: removeSummary,
    onMastered: handleMastered,
    onSummary: applySummary,
  });
  const { active, open: openNote } = activeNote;

  /**
   * 展示形式：分列看板 / 表格平铺 / 文件夹网格，切换偏好记在 localStorage
   */
  const viewMode = useNotesViewMode(VIEW_MODE_STORAGE_KEY, VIEW_MODES);
  const { view } = viewMode;

  /** 分组显示偏好：按分类分组，归档的笔记自成一列 / 一段并固定最后 */
  const grouped = useGroupedPreference(GROUPED_STORAGE_KEY);
  /** 段头折叠：收起哪几段按页存进 localStorage（网格与表格共用一份），收起的段不渲染行也不参与翻篇 */
  const { collapsedGroups, groupKeyUniverse, toggleGroup } =
    useNotesGroupCollapse(notes);

  /** 预览窗是否只是收进了置物架：保留 active 正文，恢复时同一套操作还能用 */
  const [previewMinimized, setPreviewMinimized] = useState(false);
  /** 表格视图的排序状态：默认按更新时间倒序；点同列反转、换列用该列自然默认 */
  const { sort, sortBy } = useTableSort(DEFAULT_NOTE_SORT, NOTE_SORT_DEFAULTS);
  /** 列表筛选弹层是否打开：由页面持有，切视图、刷新时不留下一个悬着的面板 */
  const [notesFilterOpen, setNotesFilterOpen] = useState(false);

  /**
   * 正文双链点开的引用层栈：一层层叠在主预览之上，关栈顶回到上一层；
   * 取正文 / 回灌摘要与主预览同一套口径。主预览关闭时整份栈一并清掉。
   */
  const referenceStack = useReferenceStack({
    onSummary: applySummary,
  });

  /**
   * 分类方案一次算好：列有哪些、标题、顺序都由记录仓库的分类清单决定，
   * 清单里没出现、但笔记里出现的分类键也会成一列，不会静默消失。
   * 用全部笔记算：筛选不该让分类清单少一项，也不该凭筛选结果重排看板。
   */
  const plan = useMemo(() => buildCategoryPlan(notes, categories), [
    notes,
    categories,
  ]);

  /** 勾选集合里的分类键：未分类的空键换占位值，与面板条目同一套口径 */
  const filterCategoryKeys = useMemo(
    () =>
      plan.columns.map((column) =>
        column.key === '' ? UNCATEGORIZED_CATEGORY : column.key,
      ),
    [plan],
  );

  /** 列表筛选条件（关键词 + 时间范围 + 指定日期 + 分类）：条件记在地址栏 query 里 */
  const notesFilter = useNotesFilter(filterCategoryKeys);
  const { apply: applyNotesFilter } = notesFilter;

  /** 当前筛选后真正参与展示的笔记：看板、表格与预览翻篇都用这一份 */
  const filteredNotes = useMemo(
    () => applyNotesFilter(notes),
    [applyNotesFilter, notes],
  );

  const columns = useMemo(
    () => groupNotesByCategory(filteredNotes, plan, grouped.grouped),
    [filteredNotes, grouped.grouped, plan],
  );

  /**
   * 分类勾选收窄时看板只留勾中的那几列：其余列只会陪着一片「这一列还没有笔记」。
   * 分组显示时「已归档」那列也留着——筛的是分类，归档的笔记仍属于这个分类，
   * 否则一筛分类，归档过的笔记就从看板上消失了。
   */
  const visibleColumns = useMemo(() => {
    if (!notesFilter.categoriesFiltered) {
      return columns;
    }

    const selected = new Set(notesFilter.categoryKeys);

    return columns.filter(
      (column) =>
        column.key === MASTERED_GROUP_KEY ||
        selected.has(column.key === '' ? UNCATEGORIZED_CATEGORY : column.key),
    );
  }, [columns, notesFilter.categoriesFiltered, notesFilter.categoryKeys]);

  /**
   * 文件夹树：根 → 分类 → 笔记（列序与列内顺序沿用 `visibleColumns`）。表格与网格共用这一棵，
   * 两档看同一层、回同一层；下钻状态挂在页面上，翻篇作用域与预览文件列表都读「当前打开的这一格」。
   */
  const gridTree = useMemo(
    () => buildEnglishGridTree(visibleColumns),
    [visibleColumns],
  );
  const gridTrail = useTrailWithUrl(gridTree, TRAIL_QUERY_PARAM, TRAIL_STORAGE_KEY);

  /**
   * 表格视图的行：一行一篇，按当前排序状态排好
   */
  const rows = useMemo(
    () => sortNoteRows(toNoteRows(filteredNotes, plan), sort, plan),
    [filteredNotes, plan, sort],
  );

  /** 当前这一层的行：表格只列当前文件夹里的笔记，顺序沿用上面的排序 */
  const levelRows = useMemo(
    () => pickLevelRows(rows, gridTrail.node.entries),
    [gridTrail.node.entries, rows],
  );

  /** 分组显示时的表格分段：按条目类型「Markdown / 已归档」切，段按段内最新更新倒序；关掉分组就是 null */
  const groups = useMemo(
    () => (grouped.grouped ? groupRowsByTag(levelRows, rowTag, (row) => row.updatedAt) : null),
    [grouped.grouped, levelRows],
  );

  /**
   * 屏幕上的行序：分组时按分段铺开，平铺时就是排序结果；收起的段不铺行——
   * 翻页、计数与预览文件列表都按「看得见的那一份」走，点「下一篇」的去向才对得上。
   */
  const rowNotes = useMemo(
    () => visibleGroupRows(levelRows, groups, collapsedGroups).map((row) => row.note),
    [collapsedGroups, groups, levelRows],
  );

  /**
   * 翻页与计数只在「当前视图看得见的那一份」里进行：
   * 看板按本列走（计数是「本篇在本列第几 / 本列共几」，不跨分类跳），
   * 表格按整表的更新时间倒序走（和屏幕上从上到下的顺序一致），
   * 网格按当前打开的文件夹走（与格子里的顺序一致）。
   * 这一份同时是文件列表、翻篇与计数的范围，三者严格同源。
   */
  const scopeNotes = useMemo<NoteSummary[]>(() => {
    if (active === null) {
      return [];
    }

    if (view === 'table') {
      return rowNotes;
    }

    if (view === 'grid') {
      return gridTrail.node.entries;
    }

    /*
     * 看板按「这一篇现在所在的那一列」走：分组显示时归档笔记在「已归档」列，
     * 按分类键找不到它，计数与翻篇会落到一个不含它的列上。
     */
    return (
      columns.find((column) =>
        column.notes.some((note) => note.name === active.name),
      )?.notes ?? []
    );
  }, [active, columns, gridTrail.node.entries, rowNotes, view]);

  /**
   * 预览 header 文件列表用的那几篇：与翻篇 / 计数同一份（`scopeNotes`），
   * 不跨分类铺开。表格按当前排序的行序，网格按当前文件夹里的笔记，
   * 看板按这一篇所在的那一列（归档篇归「已归档」列）。
   */
  const pageNotes = scopeNotes;

  const activeIndex =
    active === null
      ? -1
      : scopeNotes.findIndex((note) => note.name === active.name);

  const previewFilter = useNotePreviewFilter();

  /**
   * 列表行上的置物架能力：与预览弹窗 header 同一份判据（`@/shelf/hooks/useNoteShelf`），
   * 页面只把「笔记名 + 相对路径」交过去，不另写收架判定。
   */
  const noteShelf = useNoteShelf(NOTES_STORAGE_SCOPE);
  const { shelvedNoteKeys } = noteShelf;

  /**
   * 列表行上的「加入 / 移出置物架」：行里只有笔记名，相对路径按本页拼法补上。
   * 不打开预览，只按这一篇的整篇预览条目收进去，恢复出来仍是完整预览。
   * `sourceEl` 是被点的那颗图标，用作飞入置物架的起点。
   */
  const toggleNoteShelf = useCallback(
    (name: string, sourceEl: HTMLElement | null) => {
      noteShelf.toggleNoteShelf(
        {
          relativePath: getNoteRelativePath(name),
          title: name,
          /* 这一篇就在当前这一层：层级的键链顺手记进快照，置物架页的段头才点得回这一层 */
          trailKeys: gridTrail.actualKeys,
        },
        sourceEl,
      );
    },
    [gridTrail.actualKeys, noteShelf],
  );

  // 页面头部「刷新当前页面」按钮：重新读取仓库里的笔记
  useEffect(() => onPageRefresh(reload), [reload]);

  /**
   * 从列表 / 翻篇打开预览：任何新打开都要先取消「收在置物架」的隐藏态。
   * 这篇笔记已经收在置物架里时不开第二扇：先由置物架把那一扇接回来（快照换成当前这篇），
   * 还在页面里的那扇弹窗（含收起来藏着的）仍归页面自己装回，交给下面的原路径。
   */
  const openPreview = useCallback(
    async (name: string) => {
      /*
       * 页面里本来就有一扇（含收起来藏着的）：翻篇 / 换条归页面自己，
       * 交给置物架会把「这一次打开」变成「又接回来一扇」，两扇同屏。
       */
      if (
        active === null &&
        noteShelf.openIfShelved({
          relativePath: getNoteRelativePath(name),
          title: name,
          trailKeys: gridTrail.actualKeys,
        })
      ) {
        return;
      }

      setPreviewMinimized(false);
      await openNote(name);
    },
    [active, gridTrail.actualKeys, noteShelf, openNote],
  );

  const closePreview = useCallback(() => {
    setPreviewMinimized(false);
    activeNote.close();
  }, [activeNote]);

  /**
   * 预览 header 的文件列表点选另一篇：与看板点选同一条路，
   * 只是点击不需要等那个 Promise。单独一个稳定引用，弹窗那边的列表对象才不每次渲染都换新。
   */
  const openFromDocuments = useCallback(
    (name: string) => {
      void openPreview(name);
    },
    [openPreview],
  );

  /** 在「当前视图的可见顺序」里循环切换上一篇 / 下一篇：到头折回另一端 */
  const step = useCallback(
    (delta: number) => {
      const target = stepItem(scopeNotes, activeIndex, delta);

      if (target === undefined) {
        return;
      }

      void openPreview(target.name);
    },
    [activeIndex, openPreview, scopeNotes],
  );

  const minimizePreview = useCallback(() => setPreviewMinimized(true), []);

  return {
    notes,
    categories,
    loading,
    error,
    refresh,
    plan,
    filteredNotes,
    columns,
    visibleColumns,
    rows: levelRows,
    groups,
    collapsedGroups,
    toggleGroup,
    groupKeyUniverse,
    rowNotes,
    scopeNotes,
    pageNotes,
    gridTrail,
    activeIndex,
    sort,
    sortBy,
    viewMode,
    grouped,
    notesFilter,
    notesFilterOpen,
    setNotesFilterOpen,
    activeNote,
    referenceStack,
    previewMinimized,
    minimizePreview,
    closePreview,
    openPreview,
    openFromDocuments,
    step,
    shelvedNoteKeys,
    toggleNoteShelf,
    previewFilter,
  };
};
