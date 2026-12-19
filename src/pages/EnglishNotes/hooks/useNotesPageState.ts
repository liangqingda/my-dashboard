/**
 * 英语笔记页的状态编排：把列表取数、筛选、视图、排序、预览翻篇、
 * 预览最小化与程序坞联动这几组 hook 接到一起，页面组件只做拼装。
 *
 * 这里只做组合与派生，不新增业务判定；各能力的口径仍归各自专属 hook
 * （见同目录其它文件与 `utils/`）。
 */

import { useCallback, useEffect, useMemo, useState } from 'react';

import { useCollectionTrail } from '@/components/panels/CollectionGrid/hooks/useCollectionTrail';
import { useNoteDock } from '@/dock/hooks/useNoteDock';
import { useGroupCollapse } from '@/hooks/useGroupCollapse';
import { useGroupedPreference } from '@/hooks/useGroupedPreference';
import { useNotesViewMode } from '@/hooks/useNotesViewMode';
import { useTableSort } from '@/hooks/useTableSort';
import { getErrorMessage } from '@/utils/error';
import { visibleGroupRows } from '@/utils/grouped-rows';
import { notify } from '@/utils/notify';
import { onPageRefresh } from '@/utils/page-refresh';
import { stepItem } from '@/utils/step-item';

import {
  DEFAULT_NOTE_SORT,
  GROUPED_STORAGE_KEY,
  MASTERED_GROUP_KEY,
  NOTES_STORAGE_SCOPE,
  NOTE_SORT_DEFAULTS,
  UNCATEGORIZED_CATEGORY,
  VIEW_MODES,
  VIEW_MODE_STORAGE_KEY,
} from '../constants';
import type { NoteSummary, UseNotesPageStateResult } from '../types';
import {
  getNoteRelativePath,
  groupNoteRows,
  groupNotesByCategory,
  sortNoteRows,
  toNoteRows,
} from '../utils/notes';
import { buildCategoryPlan } from '../utils/category';
import { buildEnglishGridTree } from '../utils/grid';
import { clearNoteCache } from '../utils/note-cache';

import { useActiveNote } from './useActiveNote';
import { useEnglishNotes } from './useEnglishNotes';
import { useNotePreviewFilter } from './useNotePreviewFilter';
import { useNotesFilter } from './useNotesFilter';

/** 稳定的空数组，避免每次渲染都换新引用 */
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

  /** 当前打开的笔记与它的正文：取正文、翻篇、保存、刷新、删除、归档都在这个 hook 里 */
  const activeNote = useActiveNote({
    notes,
    onDeleted: removeSummary,
    onMastered: handleMastered,
    onSummary: applySummary,
  });
  const { active, open: openNote } = activeNote;

  /** 正文双链点开的引用笔记：独立一层叠在主预览之上，关上层回到当前这一篇；取正文 / 回灌摘要同一套口径 */
  const referenceNote = useActiveNote({
    notes,
    onDeleted: removeSummary,
    onMastered: handleMastered,
    onSummary: applySummary,
  });

  /** 展示形式：分列看板 / 表格平铺 / 文件夹网格，切换偏好记在 localStorage */
  const viewMode = useNotesViewMode(VIEW_MODE_STORAGE_KEY, VIEW_MODES);
  const { view } = viewMode;

  /** 分组显示偏好：按分类分组，归档的笔记自成一列 / 一段并固定最后 */
  const grouped = useGroupedPreference(GROUPED_STORAGE_KEY);
  /** 段头折叠：会话内状态，表格分组时收起哪几段；收起的段不参与翻篇 */
  const { collapsedGroups, toggleGroup } = useGroupCollapse<string>();

  /**
   * 正文缓存只在「停在这一页」期间有效：切到别的页面就丢掉，回来重新读一次，
   * 免得与仓库里已经改过的内容对不上（刷新页面本来就跟进程一起清空）。
   */
  useEffect(() => () => clearNoteCache(), []);

  /** 预览窗是否只是收进了程序坞：保留 active 正文，恢复时同一套操作还能用 */
  const [previewMinimized, setPreviewMinimized] = useState(false);
  /** 表格视图的排序状态：默认按更新时间倒序；点同列反转、换列用该列自然默认 */
  const { sort, sortBy } = useTableSort(DEFAULT_NOTE_SORT, NOTE_SORT_DEFAULTS);
  /** 列表筛选弹层是否打开：由页面持有，切视图、刷新时不留下一个悬着的面板 */
  const [notesFilterOpen, setNotesFilterOpen] = useState(false);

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

  /** 列表筛选条件（关键词 + 时间范围 + 指定日期 + 分类）：条件持久化在 hook 里 */
  const notesFilter = useNotesFilter(filterCategoryKeys);
  const { apply: applyNotesFilter } = notesFilter;

  /** 当前筛选后真正参与展示的笔记：看板、表格与预览翻篇都用这一份 */
  const filteredNotes = useMemo(
    () => applyNotesFilter(notes),
    [applyNotesFilter, notes],
  );

  /** 各列一次算好，看板与翻页共用同一份结果（每列只排一次；只看筛选后的笔记） */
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
   * 网格视图的文件夹树：根 → 分类 → 笔记（列序与列内顺序沿用 `visibleColumns`）。
   * 下钻状态挂在页面上：翻篇作用域与预览文件列表都要读「当前打开的这一格」。
   */
  const gridTree = useMemo(
    () => buildEnglishGridTree(visibleColumns),
    [visibleColumns],
  );
  const gridTrail = useCollectionTrail(gridTree);

  /** 表格视图的行：一行一篇，按当前排序状态排好 */
  const rows = useMemo(
    () => sortNoteRows(toNoteRows(filteredNotes, plan), sort, plan),
    [filteredNotes, plan, sort],
  );

  /**
   * 分组显示时的表格分段：段序跟随当前表头排序（默认按组内最新更新时间倒序），
   * 已归档固定最后；段内沿用上面的排序。关掉分组就是 null，表格按平铺渲染。
   */
  const groups = useMemo(
    () => (grouped.grouped ? groupNoteRows(rows, plan, sort) : null),
    [grouped.grouped, plan, rows, sort],
  );

  /**
   * 屏幕上的行序：分组时按分段铺开（段头插在段与段之间），平铺时就是排序结果。
   * 收起的段不铺行——翻页、计数与预览文件列表都按「看得见的那一份」走；
   * 观感与点「下一篇」的去向才对得上。
   */
  const rowNotes = useMemo(
    () =>
      visibleGroupRows(rows, groups, collapsedGroups).map((row) => row.note),
    [collapsedGroups, groups, rows],
  );

  /**
   * 翻页与计数只在「当前视图看得见的那一份」里进行：
   * 看板按本列走（计数是「本篇在本列第几 / 本列共几」，不跨分类跳），
   * 表格按整表的更新时间倒序走（和屏幕上从上到下的顺序一致），
   * 网格按当前打开的文件夹走（与格子里的顺序一致）。
   */
  const scopeNotes = useMemo(() => {
    if (!active) {
      return NO_NOTES;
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
      )?.notes ?? NO_NOTES
    );
  }, [active, columns, gridTrail.node.entries, rowNotes, view]);

  /**
   * 预览 header 文件列表用的那几篇：页面上看得见的那份列表——
   * 表格按当前排序的行序，看板按可见的几列逐列铺开（列内顺序与看板一致），
   * 网格按当前文件夹里的笔记。分类筛选下看板只剩一列，也就只剩那一列。
   * （翻篇 / 计数仍走 `scopeNotes`：看板只在本列里转，比这份窄。）
   */
  const pageNotes = useMemo(() => {
    if (view === 'table') {
      return rowNotes;
    }

    if (view === 'grid') {
      return gridTrail.node.entries;
    }

    return visibleColumns.flatMap((column) => column.notes);
  }, [gridTrail.node.entries, rowNotes, view, visibleColumns]);

  const activeIndex =
    active === null
      ? -1
      : scopeNotes.findIndex((note) => note.name === active.name);

  const previewFilter = useNotePreviewFilter();

  /**
   * 列表行上的程序坞能力：与预览弹窗 header 同一份判据（`@/dock/hooks/useNoteDock`），
   * 页面只把「笔记名 + 相对路径」交过去，不另写收坞判定。
   */
  const noteDock = useNoteDock(NOTES_STORAGE_SCOPE);
  const { dockedNoteKeys } = noteDock;

  /**
   * 列表行上的「加入 / 移出程序坞」：行里只有笔记名，相对路径按本页拼法补上。
   * 不打开预览，只按这一篇的整篇预览条目收进去，恢复出来仍是完整预览。
   * `sourceEl` 是被点的那颗图标，用作飞入程序坞的起点。
   */
  const toggleNoteDock = useCallback(
    (name: string, sourceEl: HTMLElement | null) => {
      noteDock.toggleNoteDock(
        { relativePath: getNoteRelativePath(name), title: name },
        sourceEl,
      );
    },
    [noteDock],
  );

  // 页面头部「刷新当前页面」按钮：重新读取仓库里的笔记
  useEffect(() => onPageRefresh(reload), [reload]);

  /**
   * 从列表 / 翻篇打开预览：任何新打开都要先取消「收在程序坞」的隐藏态。
   * 这篇笔记已经收在程序坞里时不开第二扇：先由程序坞把那一扇接回来（快照换成当前这篇），
   * 还在页面里的那扇弹窗（含收起来藏着的）仍归页面自己装回，交给下面的原路径。
   */
  const openPreview = useCallback(
    async (name: string) => {
      /*
       * 页面里本来就有一扇（含收起来藏着的）：翻篇 / 换条归页面自己，
       * 交给程序坞会把「这一次打开」变成「又接回来一扇」，两扇同屏。
       */
      if (
        active === null &&
        noteDock.openIfDocked({
          relativePath: getNoteRelativePath(name),
          title: name,
        })
      ) {
        return;
      }

      setPreviewMinimized(false);
      await openNote(name);
    },
    [active, noteDock, openNote],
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
    rows,
    groups,
    collapsedGroups,
    toggleGroup,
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
    referenceNote,
    previewMinimized,
    minimizePreview,
    closePreview,
    openPreview,
    openFromDocuments,
    step,
    dockedNoteKeys,
    toggleNoteDock,
    previewFilter,
  };
};
