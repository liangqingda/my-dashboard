import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Group, Stack, Text } from '@mantine/core';

import FilterButton from '@/components/buttons/FilterButton';
import FreeEmpty from '@/components/feedback/FreeEmpty';
import type { CheckListEntry } from '@/components/fields/FreeCheckList/types';
import { isCheckSelectionNarrowed } from '@/components/fields/FreeCheckList/utils';
import CollectionGrid from '@/components/panels/CollectionGrid';
import { useTrailWithUrl } from '@/components/panels/CollectionGrid/hooks/useTrailUrl';
import type { CollectionEntry } from '@/components/panels/CollectionGrid/types';
import CollectionShell from '@/components/panels/CollectionShell';
import { useRecordDock } from '@/dock/hooks/useRecordDock';
import { useGroupCollapse } from '@/hooks/useGroupCollapse';
import { useGroupedPreference } from '@/hooks/useGroupedPreference';
import { useNotesViewMode } from '@/hooks/useNotesViewMode';
import { useTableSort } from '@/hooks/useTableSort';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import type { MenuContentStat } from '@/layouts/MenuContentLayout';
import { formatDateTime } from '@/utils/format';
import { isoMs } from '@/utils/group-recency';
import { groupRowsByTag, visibleGroupRows } from '@/utils/grouped-rows';
import { onPageRefresh } from '@/utils/page-refresh';

import {
  DEFAULT_KNOWLEDGE_SORT,
  DEFAULT_STATUS_FILTER,
  GROUPED_STORAGE_KEY,
  KNOWLEDGE_SORT_DEFAULTS,
  LIST_LIMIT,
  SORT_LABELS,
  STATUS_COLORS,
  STATUS_LABELS,
  VIEW_MODES,
  VIEW_MODE_STORAGE_KEY,
} from './constants';
import type { StatusFilter } from './constants';
import DeleteRecordConfirm from './DeleteRecordConfirm';
import { useRecordDelete } from './hooks/useRecordDelete';
import { useRecordDetailNav } from './hooks/useRecordDetailNav';
import { useReviewRecords } from './hooks/useReviewRecords';
import RecordDetailModal from './RecordDetailModal';
import RecordsFilter from './RecordsFilter';
import RecordsSettings from './RecordsSettings';
import RecordsTable from './RecordsTable';
import { buildKnowledgeGridTree } from './utils/grid';
import {
  buildCategoryLabels,
  checklistCategoryKey,
  checklistCategoryLabel,
  filterRecords,
  recordTag,
  searchRecords,
  slicePerCategory,
  sortRecords,
} from './utils/records';

import styles from './index.scss';

/**
 * 知识库：把 learn-english 的 learning-records / mastered-learning-records 合并成一张表。
 * 搜索与筛选作用于全库，展示时每个「状态 × 分类」组合各自按表头排序（默认最近更新新的在前）截前 `LIST_LIMIT` 条；
 * 点开看详情、右侧图标删除，取数与删除都走 Vite 中间件。
 */
const Review = () => {
  const { categories, records, loading, error, refresh, reload, removeRecord } =
    useReviewRecords();

  /** 状态筛选：默认「全部」，再按学习推进在学习中 / 熟悉 / 已掌握之间切换 */
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(
    DEFAULT_STATUS_FILTER,
  );
  /** 分类多选：勾选集合存清单占位键，默认全选（清单首次取到后补上） */
  const [categoryKeys, setCategoryKeys] = useState<string[]>([]);
  /** 关键词：只在列表已有的摘要字段里过滤，敲一个字符就即时生效 */
  const [keyword, setKeyword] = useState('');

  /** 表格排序：默认最近更新倒序；点同列反转、换列用该列自然默认 */
  const { sort, sortBy } = useTableSort(
    DEFAULT_KNOWLEDGE_SORT,
    KNOWLEDGE_SORT_DEFAULTS,
  );

  // 页面标题栏的「刷新当前页面」：重新读取两个记录目录
  useEffect(() => onPageRefresh(reload), [reload]);

  /** 分类键 → 中文标题：清单缺失或没声明的分类用键名兜底，不让它静默消失 */
  const categoryLabels = useMemo(
    () => buildCategoryLabels(categories),
    [categories],
  );

  /**
   * 分类清单条目：先放清单里未隐藏的分类，再补上「记录里出现、清单没声明」的键。
   * 记录仓库加分类、或清单写漏，都不会让这条记录筛不到；空串键换未分类占位。
   */
  const categoryEntries = useMemo<CheckListEntry<string>[]>(() => {
    const declared = categories
      .filter((category) => category.hidden !== true)
      .map((category) => category.key);
    const undeclared = records
      .map((record) => record.categoryKey)
      .filter((key) => !categoryLabels.has(key));

    return Array.from(new Set([...declared, ...undeclared])).map((key) => ({
      kind: 'item',
      key: checklistCategoryKey(key),
      label: checklistCategoryLabel(categoryLabels, key),
    }));
  }, [categories, categoryLabels, records]);

  /** 清单全部可勾键（占位口径）：全选 / 收窄判定与重置都用这一份 */
  const allCategoryKeys = useMemo(
    () => categoryEntries.map((entry) => entry.key),
    [categoryEntries],
  );

  /** 首次拿到分类清单后默认全选；筛选条件不持久化，刷新页面回到全选 */
  const categoriesInitialized = useRef(false);

  useEffect(() => {
    if (categoriesInitialized.current || allCategoryKeys.length === 0) {
      return;
    }

    categoriesInitialized.current = true;
    setCategoryKeys(allCategoryKeys);
  }, [allCategoryKeys]);

  /** 关键词命中的记录：标题 / 分类标题 / 记录 ID 任一处包含即命中 */
  const searchedRecords = useMemo(
    () => searchRecords(records, keyword, categoryLabels),
    [categoryLabels, keyword, records],
  );

  /** 当前筛选结果：先关键词，再状态与分类；搜索与筛选始终作用于全库 */
  const filteredRecords = useMemo(
    () => filterRecords(searchedRecords, statusFilter, categoryKeys),
    [categoryKeys, searchedRecords, statusFilter],
  );

  /**
   * 每个「状态 × 分类」组合先各自按当前排序列截前 `LIST_LIMIT` 条，再合并：
   * 避免一个大组合把其他组合的记录挤出列表与文件夹。
   */
  const perCategoryRecords = useMemo(
    () => slicePerCategory(filteredRecords, sort, LIST_LIMIT),
    [filteredRecords, sort],
  );

  /** 展示的记录：合并后再按当前排序列全局排一遍（分类内已经截好序） */
  const visibleRecords = useMemo(
    () => sortRecords(perCategoryRecords, sort),
    [perCategoryRecords, sort],
  );

  /** 展示形态：文件夹网格 / 表格，偏好记在 localStorage，默认网格 */
  const viewMode = useNotesViewMode(VIEW_MODE_STORAGE_KEY, VIEW_MODES);
  const isGridView = viewMode.view === 'grid';
  /** 列表设置弹层的开合 */
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** 筛选面板的开合 */
  const [filterOpen, setFilterOpen] = useState(false);

  /**
   * 网格视图的文件夹树：根 → 分类 → 记录。分类顺序跟分类下拉同一套口径，
   * 空分类不产生文件夹；每个分类最多带前 `LIST_LIMIT` 条（随当前排序列截好）。
   */
  const gridTree = useMemo(
    () => buildKnowledgeGridTree(visibleRecords, categories, categoryLabels),
    [categories, categoryLabels, visibleRecords],
  );
  /** 下钻状态：当前打开到哪一层，路径条、文件夹行与详情翻篇作用域都读它；层级同步到地址栏 `path` */
  const gridTrail = useTrailWithUrl(gridTree, 'path');
  /** 当前这一层的记录：表格与网格都只列这一层 */
  const levelRecords = gridTrail.node.entries;

  /**
   * 空态只在拿到结果后出：读取中 / 失败时不出「还没有记录」的结论。
   * 表格视图才用它——这一层既没有文件夹也没有记录才报空；网格的空态与骨架由 `CollectionGrid` 自己给。
   */
  const showEmpty =
    !loading &&
    error === null &&
    levelRecords.length === 0 &&
    gridTrail.node.folders.length === 0;

  /** 分组开关：默认开启。两档都按学习状态切段（分类是文件夹，平铺在段之上） */
  const grouping = useGroupedPreference(GROUPED_STORAGE_KEY);
  /** 各段折叠状态：会话内记，刷新后重新展开 */
  const { collapsedGroups, toggleGroup } = useGroupCollapse<string>();

  /** 表格分段：按条目类型（学习状态）切，段按段内最新更新倒序；入参已是排序 + 截断后的记录 */
  const groups = useMemo(
    () =>
      grouping.grouped
        ? groupRowsByTag(levelRecords, recordTag, (record) =>
            isoMs(record.updatedAt),
          )
        : null,
    [grouping.grouped, levelRecords],
  );

  /** 列表滚动容器的视口：换筛选后把滚动位置拉回顶部，否则会停在上一份结果的中间 */
  const viewportRef = useRef<HTMLDivElement>(null);

  /**
   * 详情与删除的作用域：两档都只翻当前文件夹内的记录，表格分组时跳过收起的段，
   * 翻篇与列表读到的一致。
   */
  const scopeRecords = visibleGroupRows(levelRecords, groups, collapsedGroups);

  /** 详情的开合、翻页与计数（范围就是屏幕上这一个作用域，和列表计数一致）；打开的记录同步到地址栏 `note` */
  const detail = useRecordDetailNav({
    records: scopeRecords,
    urlParam: 'note',
  });

  /**
   * 详情里正开着的那条摘要：删除要从摘要里取标题（确认框要说清删的是哪一条）。
   * 关着或记录已被筛掉时为 null，详情 header 也就不给删除入口。
   */
  const activeRecord =
    detail.activeIndex >= 0 ? (scopeRecords[detail.activeIndex] ?? null) : null;

  /** 筛选项变了：滚动位置回顶、关掉详情，从新结果的第一条看起 */
  const resetList = useCallback(() => {
    detail.resetDetail();
    viewportRef.current?.scrollTo({ top: 0 });
  }, [detail]);

  /** 分类勾选是否真的收窄：勾满不算条件，一个没勾也算条件（会筛成空列表） */
  const categoriesFiltered = isCheckSelectionNarrowed(
    allCategoryKeys,
    categoryKeys,
  );

  /** 有没有筛选条件生效：状态不在默认档 / 分类收窄 / 关键词非空，任一成立即点亮筛选图标 */
  const filterActive =
    statusFilter !== DEFAULT_STATUS_FILTER ||
    categoriesFiltered ||
    keyword.trim() !== '';

  /** 重置筛选：回到默认状态 + 全部分类 + 无关键词，列表回顶、关详情 */
  const resetFilter = useCallback(() => {
    setStatusFilter(DEFAULT_STATUS_FILTER);
    setCategoryKeys(allCategoryKeys);
    setKeyword('');
    resetList();
  }, [allCategoryKeys, resetList]);

  /** 删除编排：确认框、请求态与提交提示与程序坞详情窗共用 */
  const deletion = useRecordDelete({
    onDeleted: (id) => {
      removeRecord(id);
      detail.closeIfDeleted(id);
    },
  });

  /** 条目的程序坞能力：与详情弹窗 header 同一份判据（`useRecordDock`），身份只有记录 ID */
  const { dockedRecordIds, toggleRecordDock } = useRecordDock();

  /**
   * 网格里这一层的条目：标题 + 更新时间，末行跟着一句复习状态；
   * 记录没有笔记路径可抄，悬停复制的是记录 ID（`<分类>:<键>`，详情弹窗认的那一个），
   * 旁边那颗与表格行同一份口径，把这条记录的详情收进 / 移出程序坞。
   * 分组展示时按学习状态切段（学习中 / 熟悉 / 已掌握），段序按段内最新更新倒序。
   */
  const gridEntries = useMemo<CollectionEntry[]>(
    () =>
      levelRecords.map((record) => ({
        group: {
          key: record.status,
          label: STATUS_LABELS[record.status],
        },
        tag: {
          label: STATUS_LABELS[record.status],
          color: STATUS_COLORS[record.status],
        },
        copy: { label: '复制记录 ID', text: record.id },
        dock: {
          docked: dockedRecordIds.has(record.id),
          onToggle: (sourceEl) =>
            toggleRecordDock(
              { recordId: record.id, title: record.title },
              sourceEl,
            ),
        },
        key: record.id,
        meta: formatDateTime(record.updatedAt) || undefined,
        title: record.title,
        updatedMs: isoMs(record.updatedAt),
      })),
    [dockedRecordIds, levelRecords, toggleRecordDock],
  );

  /** 网格里点开一条：键 → 记录，再走与表格同一套打开逻辑 */
  const openGridRecord = useCallback(
    (key: string) => {
      const record = levelRecords.find((item) => item.id === key);

      if (record !== undefined) {
        detail.openRecord(record);
      }
    },
    [detail, levelRecords],
  );

  /**
   * 网格空态：库本身没有与筛过之后没有，说法分开。
   * 网格视图的骨架、遮罩与空态都由 `CollectionGrid` 自己按 `loading` 判。
   */
  const gridEmpty =
    records.length === 0
      ? { message: '记录库里还没有条目' as const }
      : {
          description: '换个关键词或放宽筛选条件再试',
          message: '没有符合当前筛选条件的记录',
        };

  /**
   * 标题旁的上限说明：有分类被截过才挂一条纯文案——没被截断就不用额外交代，
   * 口径跟表头计数（`展示 / 命中`）同一套；不做悬停 tip，直接写清每类各状态按什么排序取前几条。
   */
  const stats = useMemo<MenuContentStat[]>(
    () =>
      perCategoryRecords.length < filteredRecords.length
        ? [
            {
              label: '',
              value: `每类各状态按${SORT_LABELS[sort.key]}取前 ${LIST_LIMIT} 条`,
            },
          ]
        : [],
    [filteredRecords.length, perCategoryRecords.length, sort.key],
  );

  return (
    <MenuContentLayout
      actions={
        <>
          <FilterButton
            active={filterActive}
            label="筛选记录"
            onChange={setFilterOpen}
            opened={filterOpen}
            shortcut="S"
            width={288}
          >
            <RecordsFilter
              categoryEntries={categoryEntries}
              categoryKeys={categoryKeys}
              keyword={keyword}
              onCategoryKeysChange={(keys) => {
                setCategoryKeys(keys);
                resetList();
              }}
              onKeywordChange={(value) => {
                setKeyword(value);
                resetList();
              }}
              onReset={resetFilter}
              onStatusChange={(value) => {
                setStatusFilter(value);
                resetList();
              }}
              status={statusFilter}
            />
          </FilterButton>
          <RecordsSettings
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
      onNavigateParent={gridTrail.canGoUp ? gridTrail.goToParent : undefined}
      onToggleFilter={() => setFilterOpen(!filterOpen)}
      stats={stats}
      title="英语知识库"
    >
      <Stack className={styles.shell} gap="sm">
        {error !== null ? (
          <Alert color="red" title="读取记录失败">
            <Group gap="sm" justify="space-between" wrap="nowrap">
              <Text size="xs">{error}</Text>
              <Button onClick={refresh} size="xs" variant="light">
                重试
              </Button>
            </Group>
          </Alert>
        ) : null}

        {/* 网格：首屏骨架瓦片、已有旧内容盖遮罩都由 `CollectionGrid` 自己判 */}
        {isGridView ? (
          <CollectionGrid
            countUnit="条"
            empty={gridEmpty}
            entries={gridEntries}
            folders={gridTrail.node.folders}
            grouped={grouping.grouped}
            loading={loading}
            onOpenEntry={openGridRecord}
            onOpenFolder={gridTrail.openFolder}
            trail={gridTrail.trail}
            viewportRef={viewportRef}
          />
        ) : null}

        {!isGridView && showEmpty ? (
          <FreeEmpty
            icon={records.length === 0 ? 'inbox' : 'searchOff'}
            message={
              records.length === 0
                ? '记录库里还没有条目'
                : '没有符合当前筛选条件的记录'
            }
          />
        ) : null}

        {/* 表格：首屏铺骨架行、已有旧行盖遮罩都由 `RecordsTable` 自己判 */}
        {!isGridView && !showEmpty ? (
          <CollectionShell trail={gridTrail.trail}>
            <RecordsTable
              categoryLabels={categoryLabels}
              collapsedGroups={collapsedGroups}
              countUnit="条"
              folders={gridTrail.node.folders}
              groups={groups}
              loading={loading}
              onDelete={deletion.requestDelete}
              onOpen={detail.openRecord}
              onOpenFolder={gridTrail.openFolder}
              onSort={sortBy}
              onToggleGroup={toggleGroup}
              records={levelRecords}
              sort={sort}
              totalCount={filteredRecords.length}
              viewportRef={viewportRef}
            />
          </CollectionShell>
        ) : null}
      </Stack>

      <RecordDetailModal
        confirming={deletion.pendingDelete !== null}
        nav={detail.nav}
        onClose={detail.closeDetail}
        onRequestDelete={
          activeRecord === null ? null : () => deletion.requestDelete(activeRecord)
        }
        recordId={detail.activeId}
        title={detail.activeTitle}
      />
      <DeleteRecordConfirm
        loading={deletion.deleting}
        onCancel={deletion.cancelDelete}
        onConfirm={deletion.confirmDelete}
        record={deletion.pendingDelete}
      />
    </MenuContentLayout>
  );
};

export default Review;
