import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Group, Stack, Text } from '@mantine/core';

import FilterButton from '@/components/buttons/FilterButton';
import { isCheckSelectionNarrowed } from '@/components/fields/FreeCheckList/utils';
import CollectionGrid from '@/components/panels/CollectionGrid';
import { useTrailWithUrl } from '@/components/panels/CollectionGrid/hooks/useTrailUrl';
import type { CollectionEntry } from '@/components/panels/CollectionGrid/types';
import CollectionShell from '@/components/panels/CollectionShell';
import { useNoteDock } from '@/dock/hooks/useNoteDock';
import { useGroupCollapse } from '@/hooks/useGroupCollapse';
import { useGroupedPreference } from '@/hooks/useGroupedPreference';
import { useNotesViewMode } from '@/hooks/useNotesViewMode';
import { useStoredState } from '@/hooks/useStoredState';
import { useUrlCategoryFilter } from '@/hooks/useUrlCategoryFilter';
import { useUrlFilterParam } from '@/hooks/useUrlFilterParam';
import { useNoteReferenceStack } from '@/hooks/useNoteReferenceStack';
import type { MenuContentLayoutProps } from '@/layouts/MenuContentLayout/types';
import { scopedStorageKey } from '@/utils/page-storage';
import { getErrorMessage } from '@/utils/error';
import { isoMs } from '@/utils/group-recency';
import { groupRowsByTag, visibleGroupRows } from '@/utils/grouped-rows';
import {
  CATEGORY_PARAM,
  KEYWORD_PARAM,
  QUERY_TEXT_CODEC,
} from '@/utils/filter-query';
import { onPageRefresh } from '@/utils/page-refresh';
import { notify } from '@/utils/notify';
import { fetchStudyNote, type StudyRecord, type StudyScope } from '@/utils/study-notes';

import {
  FILTER_PANEL_MAX_HEIGHT,
  FILTER_PANEL_WIDTH,
  STUDY_LIST_SORT_CODEC,
  VIEW_MODES,
} from './constants';
import NotePreviewModal from './note-preview-modal';
import StudyFilter from './study-filter';
import StudySettings from './study-settings';
import StudyTable from './study-table';
import { useActiveStudy } from './hooks/useActiveStudy';
import { useStudyNotes } from './hooks/useStudyNotes';
import type { StudySortKey } from './types';
import { buildStudyGridTree } from './utils/grid';
import { readStudyCache, writeStudyCache } from './utils/note-cache';
import {
  DIRECTORY_GROUP_KEY,
  DIRECTORY_TAG_LABEL,
  isDirectoryNote,
  matchesKeyword,
  nextListSort,
  recordTag,
  sortRecords,
  sortStateOf,
  updatedAtLabel,
} from './utils/study';

import styles from './index.scss';

type StudyNotesProps = {
  scope: StudyScope;
  children: (layout: Omit<MenuContentLayoutProps, 'title'>) => ReactNode;
};

/** 恒排最前的条目段：目录篇压在普通笔记之前、也压在文件夹段之上，网格与表格同一口径 */
const PINNED_GROUP_KEYS = [DIRECTORY_GROUP_KEY];

/** 按目录浏览只读专题，列表与预览偏好、索引缓存和程序坞按来源隔离。 */
const StudyNotes = ({ scope, children }: StudyNotesProps) => {
  const { categories, orders, records, loading, error, refresh, reload } =
    useStudyNotes({ scope });

  // 页面标题栏的「刷新当前页面」：重新扫一次目录
  useEffect(() => onPageRefresh(reload), [reload]);

  /**
   * 分类键：缺省即全选（地址栏不带 `c`），收窄后才把勾中的键写进 query；
   * 清单晚于首次渲染到达，URL 上残留的旧键按交集过滤，不会把列表筛成空。
   */
  const allKeys = useMemo(
    () => categories.map((category) => category.key),
    [categories],
  );
  const { keys: categoryKeys, setKeys: setCategoryKeys } = useUrlCategoryFilter(
    CATEGORY_PARAM,
    allKeys,
  );
  /** 关键词：标题与路径里匹配，敲一个字符就即时生效；值进地址栏 `q` */
  const [keyword, setKeyword] = useUrlFilterParam(KEYWORD_PARAM, QUERY_TEXT_CODEC);
  const [filterOpen, setFilterOpen] = useState(false);

  /** 分组偏好：只记「是否分组」，默认分组；打开后按目录篇与普通笔记切段（段头吸顶） */
  const grouping = useGroupedPreference(scopedStorageKey(scope, 'grouped'));
  /** 展示形态：文件夹网格 / 表格，偏好记在 localStorage，默认网格 */
  const viewMode = useNotesViewMode(scopedStorageKey(scope, 'view-mode'), VIEW_MODES);
  const isGridView = viewMode.view === 'grid';
  /** 段头折叠：会话内状态，分组时收起哪几段；收起祖先时整棵子树都不铺 */
  const { collapsedGroups, toggleGroup } = useGroupCollapse<string>();
  /** 列表设置弹层是否打开：由页面持有，关掉页面时不留一个悬着的弹层 */
  const [settingsOpen, setSettingsOpen] = useState(false);

  /**
   * 列表顺序：默认更新时间新的在前，可切到「目录顺序」（按这一层目录篇的链接先后）。
   * 网格的文件夹顺序、表格的行顺序与翻篇顺序读同一份——一页只有一个排序口径。
   */
  const [listSort, setListSort] = useStoredState(
    scopedStorageKey(scope, 'sort'),
    STUDY_LIST_SORT_CODEC,
  );
  /* 排序状态喂给 `sortRecords` 与 memo 过的表格：保持同一引用，换一档才换一次 */
  const sort = useMemo(() => sortStateOf(listSort), [listSort]);
  const ordered = listSort === 'directory';
  /** 点表头：切到这一列，同一列再点反转方向（与全站表头排序同一套切换规则） */
  const sortBy = useCallback(
    (key: StudySortKey) => {
      if (key !== 'directory') {
        setListSort(nextListSort(listSort, key));
      }
    },
    [listSort, setListSort],
  );

  /** 当前筛选后的记录：按表头排序，表格与分组、翻篇都用这一份 */
  const visibleRecords = useMemo(
    () =>
      sortRecords(
        records.filter(
          (record) =>
            categoryKeys.includes(record.category) &&
            matchesKeyword(record, keyword),
        ),
        sort,
      ),
    [categoryKeys, keyword, records, sort],
  );

  /**
   * 文件夹树：根 → 领域 → 目录 → … → 笔记。网格与表格共用这一棵（两档看同一层、回同一层），
   * 「文件与同名文件夹并排」的口径也对两档一起生效。
   */
  const gridTree = useMemo(
    () => buildStudyGridTree(visibleRecords, categories, { ordered, orders }),
    [categories, ordered, orders, visibleRecords],
  );
  /** 下钻状态：当前打开到哪一层，路径条、文件夹行与翻篇作用域都读它；层级同步到地址栏 `path` */
  const gridTrail = useTrailWithUrl(gridTree, 'path');
  /** 当前这一层的笔记：表格与网格都只列这一层 */
  const levelRecords = gridTrail.node.entries;

  /** 分组显示时的分段：按条目类型「目录 / 笔记」切，目录段恒置顶，其余按组内最新更新时间倒序；关掉分组就是 null */
  const groups = useMemo(
    () =>
      grouping.grouped
        ? groupRowsByTag(
            levelRecords,
            recordTag,
            (record) => isoMs(record.updatedAt),
            PINNED_GROUP_KEYS,
          )
        : null,
    [grouping.grouped, levelRecords],
  );

  /**
   * 屏幕上真正铺出来的行：两档都只铺当前文件夹里的笔记，表格分组时再跳过收起的段。
   * 翻篇、预览列表与详情都读这一份，才点得到看得见的条目。
   */
  const pageRecords = useMemo(
    () => visibleGroupRows(levelRecords, groups, collapsedGroups),
    [collapsedGroups, groups, levelRecords],
  );

  /** 主预览：打开的那篇只留在内存里；正文索引路径点开的引用层压到栈上 */
  const activeNote = useActiveStudy({ notes: pageRecords });
  /**
   * 正文双链点开的引用层栈：一层层叠在主预览之上，关栈顶回到上一层；
   * 主预览关闭时整份栈一并清掉，不留下悬空的引用层。
   */
  const referenceStack = useNoteReferenceStack<StudyRecord, string>({
    identify: (record) => record.path,
    readCache: (record) => readStudyCache(record.path),
    writeCache: (record, body) => writeStudyCache(record.path, body),
    fetchBody: (record) => fetchStudyNote(record.path),
    toContent: (body) => body,
    onError: (_record, error) =>
      notify({
        color: 'red',
        message: getErrorMessage(error, '读取这篇学习笔记失败'),
      }),
  });

  /** 列表加载态：数据还没到，先按首屏骨架对待，别铺空列表 */
  const listLoading = loading;

  /** 列表滚动容器的视口：换筛选后把滚动位置拉回顶部 */
  const viewportRef = useRef<HTMLDivElement>(null);

  const resetFilter = useCallback(() => {
    setKeyword('');
    setCategoryKeys(allKeys);
  }, [allKeys, setCategoryKeys, setKeyword]);

  const filterActive =
    keyword.trim() !== '' ||
    isCheckSelectionNarrowed(allKeys, categoryKeys);

  /** 列表 / 网格条目的程序坞能力：与预览窗 header 同一份判据（`useNoteDock`） */
  const noteDock = useNoteDock(scope);
  /** 当前打开的那篇与打开动作：拆开取名，回调的依赖才是稳定引用（memo 表格不被击穿） */
  const { active: openedNote, open: openStudy } = activeNote;

  /** 条目里只有记录：整篇预览按标题收，正文按笔记路径恢复 */
  const toggleRecordDock = useCallback(
    (record: StudyRecord, sourceEl: HTMLElement | null) => {
      noteDock.toggleNoteDock(
        { relativePath: record.path, title: record.title },
        sourceEl,
      );
    },
    [noteDock],
  );

  /** 打开一篇：这一篇已经收在程序坞里时不开第二扇，由程序坞把那一扇接回来 */
  const openRecord = useCallback(
    (record: StudyRecord) => {
      if (
        openedNote === null &&
        noteDock.openIfDocked({
          relativePath: record.path,
          title: record.title,
        })
      ) {
        return;
      }

      openStudy(record);
    },
    [noteDock, openStudy, openedNote],
  );

  /**
   * 网格里这一层的条目：名称 + 更新时间，悬停可复制这篇的相对路径、收进 / 移出程序坞
   * （`record.path` 包含仓库内的完整相对路径，与预览弹窗那颗复制同一个值）。
   * 分组展示时按「目录 / 笔记」切段：拆分母篇压「目录」徽标，这两种条目在同一层是并排的。
   */
  const gridEntries = useMemo<CollectionEntry[]>(
    () =>
      levelRecords.map((record) => ({
        copy: { label: '复制相对路径', text: record.path },
        dock: {
          docked: noteDock.dockedNoteKeys.has(record.title),
          onToggle: (sourceEl) => toggleRecordDock(record, sourceEl),
        },
        group: recordTag(record),
        key: record.path,
        meta: updatedAtLabel(record.updatedAt) || undefined,
        tag: isDirectoryNote(record)
          ? { label: DIRECTORY_TAG_LABEL, color: 'blue' }
          : undefined,
        title: record.title,
        updatedMs: isoMs(record.updatedAt),
      })),
    [levelRecords, noteDock.dockedNoteKeys, toggleRecordDock],
  );

  /** 网格里点开一篇：键 → 记录，再走与表格同一套打开逻辑（已在坞里就不开第二扇） */
  const openGridRecord = useCallback(
    (key: string) => {
      const record = levelRecords.find((item) => item.path === key);

      if (record !== undefined) {
        openRecord(record);
      }
    },
    [levelRecords, openRecord],
  );

  /** 网格空态：筛过没有与这一层本来就没有，说法分开 */
  const gridEmpty = filterActive
    ? {
        description: '换个关键词或放宽分类条件再试',
        message: '没有符合当前筛选条件的笔记',
      }
    : { message: '这里还没有笔记' };

  return (
    <>
      {children({
        actions: (
          <>
            <FilterButton
              active={filterActive}
              label="筛选笔记"
              maxHeight={FILTER_PANEL_MAX_HEIGHT}
              onChange={setFilterOpen}
              opened={filterOpen}
              shortcut="S"
              width={FILTER_PANEL_WIDTH}
            >
              <StudyFilter
                categories={categories}
                categoryKeys={categoryKeys}
                keyword={keyword}
                onCategoryKeysChange={setCategoryKeys}
                onKeywordChange={setKeyword}
                onReset={resetFilter}
              />
            </FilterButton>
            {/* 列表设置：视图形态、分组展示与列表顺序，网格与表格共用一套 */}
            <StudySettings
              grouped={grouping.grouped}
              listSort={listSort}
              onGroupedChange={grouping.setGrouped}
              onListSortChange={setListSort}
              onOpenChange={setSettingsOpen}
              onViewChange={viewMode.setView}
              opened={settingsOpen}
              view={viewMode.view}
            />
          </>
        ),
        fill: true,
        onNavigateParent: gridTrail.canGoUp ? gridTrail.goToParent : undefined,
        onToggleFilter: () => setFilterOpen(!filterOpen),
        children: (
          <Stack className={styles.shell} gap="sm">
            {error !== null ? (
              <Alert color="red" title="读取笔记失败">
                <Group gap="sm" justify="space-between" wrap="nowrap">
                  <Text size="xs">{error}</Text>
                  <Button onClick={refresh} size="xs" variant="light">
                    重试
                  </Button>
                </Group>
              </Alert>
            ) : null}

            {isGridView ? (
              <CollectionGrid
                countUnit="篇"
                empty={gridEmpty}
                entries={gridEntries}
                folders={gridTrail.node.folders}
                grouped={grouping.grouped}
                loading={listLoading}
                onOpenEntry={openGridRecord}
                onOpenFolder={gridTrail.openFolder}
                pinnedGroupKeys={PINNED_GROUP_KEYS}
                trail={gridTrail.trail}
                viewportRef={viewportRef}
              />
            ) : (
              <CollectionShell trail={gridTrail.trail}>
                <StudyTable
                  collapsedGroups={collapsedGroups}
                  countUnit="篇"
                  filtered={filterActive}
                  folders={gridTrail.node.folders}
                  groups={groups}
                  hideCategory={groups !== null}
                  loading={listLoading}
                  onOpen={openRecord}
                  onOpenFolder={gridTrail.openFolder}
                  onSort={sortBy}
                  onToggleGroup={toggleGroup}
                  pinnedGroupKeys={PINNED_GROUP_KEYS}
                  records={levelRecords}
                  sort={sort}
                  viewportRef={viewportRef}
                />
              </CollectionShell>
            )}
          </Stack>
        ),
      })}

      <NotePreviewModal
        active={activeNote.active}
        body={activeNote.body}
        linkNotes={records}
        loading={activeNote.loading}
        notes={pageRecords}
        onClose={() => {
          activeNote.close();
          referenceStack.closeAll();
        }}
        onNext={activeNote.next}
        onOpen={openRecord}
        onOpenNote={referenceStack.open}
        onPrevious={activeNote.previous}
        onRefresh={activeNote.refresh}
        opened={activeNote.active !== null}
        position={activeNote.position}
        scope={scope}
      />

      {/* 双链引用层栈：一层层叠在主预览之上，返回箭头收起栈顶这一层，底下各篇保留 */}
      {referenceStack.entries.map((entry) => (
        <NotePreviewModal
          active={entry.record}
          back={{ label: '返回上一篇', onClick: referenceStack.closeTop }}
          body={entry.body}
          key={entry.record.path}
          linkNotes={records}
          loading={entry.loading}
          notes={pageRecords}
          onClose={referenceStack.closeTop}
          onNext={null}
          onOpen={referenceStack.open}
          onOpenNote={referenceStack.open}
          onPrevious={null}
          onRefresh={referenceStack.refreshTop}
          opened
          position={undefined}
          scope={scope}
          standalone
        />
      ))}
    </>
  );
};

export default StudyNotes;
