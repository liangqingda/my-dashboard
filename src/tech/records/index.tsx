import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Group, Stack, Text } from '@mantine/core';

import FilterButton from '@/components/buttons/FilterButton';
import CollectionGrid from '@/components/panels/CollectionGrid';
import { useTrailWithUrl } from '@/components/panels/CollectionGrid/hooks/useTrailUrl';
import type { CollectionEntry } from '@/components/panels/CollectionGrid/types';
import CollectionShell from '@/components/panels/CollectionShell';
import { useNoteDock } from '@/dock/hooks/useNoteDock';
import { useGroupCollapse } from '@/hooks/useGroupCollapse';
import { useGroupedPreference } from '@/hooks/useGroupedPreference';
import { useNotesViewMode } from '@/hooks/useNotesViewMode';
import { useTableSort } from '@/hooks/useTableSort';
import { useNoteReferenceStack } from '@/hooks/useNoteReferenceStack';
import type { MenuContentLayoutProps } from '@/layouts/MenuContentLayout/types';
import { scopedStorageKey } from '@/utils/page-storage';
import { getErrorMessage } from '@/utils/error';
import { isoMs } from '@/utils/group-recency';
import { groupRowsByTag, visibleGroupRows } from '@/utils/grouped-rows';
import { onPageRefresh } from '@/utils/page-refresh';
import { fetchTechNote, type TechRecord } from '@/utils/tech-notes';

import {
  DEFAULT_TECH_SORT,
  NOTES_STORAGE_SCOPE,
  TECH_SORT_DEFAULTS,
  VIEW_MODES,
} from './constants';
import NotePreviewModal from './note-preview-modal';
import NotesFilter from './notes-filter';
import NotesSettings from './notes-settings';
import NotesTable from './notes-table';
import { useActiveNote } from './hooks/useActiveNote';
import { useNotesFilter } from './hooks/useNotesFilter';
import { useTechNotes } from './hooks/useTechNotes';
import { buildTechGridTree } from './utils/grid';
import { selectSection } from './utils/section';
import type { TechDirectory } from './utils/section';
import { readNoteCache, writeNoteCache } from './utils/note-cache';
import {
  buildCategoryLabels,
  recordTag,
  sortRecords,
  updatedAtLabel,
} from './utils/notes';

import styles from './index.scss';

type TechRecordsProps = {
  directory: TechDirectory;
  children: (layout: Omit<MenuContentLayoutProps, 'title'>) => ReactNode;
};

const COUNT_UNITS = { solutions: '篇', interviews: '题', frontier: '条' };
const LABELS = {
  solutions: '解决方案',
  interviews: '面试题',
  frontier: '前沿动态',
};

/** 三个页面各自筛选和翻篇，双链始终从完整索引查找。 */
const TechRecords = ({ directory, children }: TechRecordsProps) => {
  const {
    categories: allCategories,
    groups: allGroups,
    records: allRecords,
    loading,
    error,
    refresh,
    reload,
  } = useTechNotes();
  const {
    records,
    categories,
    groups: categoryGroups,
  } = useMemo(
    () => selectSection(directory, allRecords, allCategories, allGroups),
    [allCategories, allGroups, allRecords, directory],
  );
  const scope = `tech-${directory}`;
  const label = LABELS[directory];
  const countUnit = COUNT_UNITS[directory];

  // 页面标题栏的「刷新当前页面」：重新读取索引
  useEffect(() => onPageRefresh(reload), [reload]);

  /** 分类键 → 中文标题：清单缺失或没声明的分类用键名兜底，不让它静默消失 */
  const categoryLabels = useMemo(
    () => buildCategoryLabels(categories),
    [categories],
  );

  /** 列表筛选条件（关键词 + 时间范围 + 指定日期 + 分类）：条件记在地址栏 query 里 */
  const notesFilter = useNotesFilter(categoryLabels);
  const [notesFilterOpen, setNotesFilterOpen] = useState(false);

  /** 分组显示偏好：记在 localStorage 里，默认分组 */
  const grouped = useGroupedPreference(scopedStorageKey(scope, 'grouped'));
  /** 展示形态：文件夹网格 / 表格，偏好记在 localStorage，默认网格 */
  const viewMode = useNotesViewMode(
    scopedStorageKey(scope, 'view-mode'),
    VIEW_MODES,
  );
  const isGridView = viewMode.view === 'grid';
  /** 段头折叠：会话内状态，分组时收起哪几段；收起的段不参与翻篇 */
  const { collapsedGroups, toggleGroup } = useGroupCollapse<string>();
  /** 列表设置弹层是否打开：由页面持有，关掉页面时不留一个悬着的弹层 */
  const [settingsOpen, setSettingsOpen] = useState(false);

  /** 表格排序：默认最近更新倒序；点同列反转、换列用该列自然默认 */
  const { sort, sortBy } = useTableSort(DEFAULT_TECH_SORT, TECH_SORT_DEFAULTS);

  /** 当前筛选后真正参与展示的记录：按表头排序，表格与预览翻篇都用这一份 */
  const visibleRecords = useMemo(
    () => sortRecords(notesFilter.apply(records), sort),
    [notesFilter, records, sort],
  );

  /**
   * 按当前页面建立目录树。网格与表格共用这一棵（两档看同一层、回同一层），
   * 分类顺序跟同一份清单。
   */
  const gridTree = useMemo(
    () => buildTechGridTree(visibleRecords, categories, categoryGroups),
    [categoryGroups, categories, visibleRecords],
  );
  /** 下钻状态：当前打开到哪一层，路径条、文件夹行与翻篇作用域都读它；层级同步到地址栏 `path` */
  const gridTrail = useTrailWithUrl(gridTree, 'path');
  /** 当前这一层的记录：表格与网格都只列这一层 */
  const levelRecords = gridTrail.node.entries;

  /** 分组显示时的表格分段：按条目类型「未掌握 / 已掌握」切，段按组内最新更新时间倒序；关掉分组就是 null */
  const groups = useMemo(
    () =>
      grouped.grouped
        ? groupRowsByTag(levelRecords, recordTag, (record) =>
            isoMs(record.updatedAt),
          )
        : null,
    [grouped.grouped, levelRecords],
  );

  /**
   * 屏幕上真正铺出来的行：两档都只铺当前文件夹里的记录，表格分组时再跳过收起的段。
   * 翻篇、计数与预览列表都按「看得见的那一份」走。
   */
  const pageRecords = useMemo(
    () => visibleGroupRows(levelRecords, groups, collapsedGroups),
    [collapsedGroups, groups, levelRecords],
  );

  /** 详情的开合、取正文与翻篇；归档写成功后重拉索引，让列表徽标跟上。打开的那篇只留在内存里 */
  const activeNote = useActiveNote({
    notes: pageRecords,
    onMastered: reload,
  });
  /**
   * 正文双链点开的引用层栈：一层层叠在主预览之上，关栈顶回到上一层；
   * 主预览关闭时整份栈一并清掉，不留下悬空的引用层。
   */
  const referenceStack = useNoteReferenceStack<TechRecord, string>({
    identify: (record) => record.id,
    readCache: (record) => readNoteCache(record.note)?.content,
    writeCache: (record, body) => writeNoteCache(record, body),
    fetchBody: (record) => fetchTechNote(record.note),
    toContent: (body) => body,
    failureContent: (_record, error) =>
      `> 读取失败：${getErrorMessage(error, '读取笔记正文失败')}`,
  });

  /** 列表行的程序坞能力：与预览窗 header 同一份判据（`useNoteDock`） */
  const noteDock = useNoteDock(NOTES_STORAGE_SCOPE);
  /** 列表加载态：数据还没到，先按首屏骨架对待，别铺空列表 */
  const listLoading = loading;
  /** 当前打开的那条与打开动作：拆开取名，回调的依赖才是稳定引用（memo 表格不被击穿） */
  const { active: openedRecord, open: openNote } = activeNote;

  /** 行里只有记录：整篇预览按标题收，正文按笔记路径恢复 */
  const toggleRecordDock = useCallback(
    (record: TechRecord, sourceEl: HTMLElement | null) => {
      noteDock.toggleNoteDock(
        { relativePath: record.note, title: record.title },
        sourceEl,
      );
    },
    [noteDock],
  );

  /**
   * 打开一条记录：这一篇已经收在程序坞里时不开第二扇，由程序坞把那一扇接回来
   * （页面弹窗本来就开着时仍归页面自己，翻篇不经过这里）。
   */
  const openRecord = useCallback(
    (record: TechRecord) => {
      if (
        openedRecord === null &&
        noteDock.openIfDocked({
          relativePath: record.note,
          title: record.title,
        })
      ) {
        return;
      }

      openNote(record);
    },
    [noteDock, openNote, openedRecord],
  );

  /** 列表滚动容器的视口：换筛选后把滚动位置拉回顶部 */
  const viewportRef = useRef<HTMLDivElement>(null);

  /** 这一层的文件夹：网格瓦片与表格文件夹行共用节点本身的键 / 名称 / 计数 */
  const gridFolders = gridTrail.node.folders;

  /**
   * 网格里这一层的条目：文件名 + 更新时间，已掌握的末行补一句状态，悬停可复制这篇的相对路径、
   * 收进 / 移出程序坞——与表格行尾那两颗同一份口径（复制 `record.note`，收坞按标题认篇）。
   * 分组展示时按「未掌握 / 已掌握」切段（与末行徽标同一套词）：归档只改记录标记，这类条目仍留在原分类文件夹里。
   */
  const gridEntries = useMemo<CollectionEntry[]>(
    () =>
      levelRecords.map((record) => ({
        group: recordTag(record),
        tag: record.mastered ? { label: '已掌握', color: 'teal' } : undefined,
        copy: { label: '复制相对路径', text: record.note },
        dock: {
          docked: noteDock.dockedNoteKeys.has(record.title),
          onToggle: (sourceEl) => toggleRecordDock(record, sourceEl),
        },
        key: record.id,
        meta: updatedAtLabel(record.updatedAt) || undefined,
        title: record.title,
        updatedMs: isoMs(record.updatedAt),
      })),
    [levelRecords, noteDock.dockedNoteKeys, toggleRecordDock],
  );

  /** 网格里点开一条：键 → 记录，再走与表格同一套打开逻辑（已在坞里就不开第二扇） */
  const openGridRecord = useCallback(
    (key: string) => {
      const record = levelRecords.find((item) => item.id === key);

      if (record !== undefined) {
        openRecord(record);
      }
    },
    [levelRecords, openRecord],
  );

  /** 网格空态：筛过没有与这一层本来就没有，说法分开 */
  const gridEmpty = notesFilter.active
    ? {
        description: '换个关键词或放宽时间 / 分类条件再试',
        message: `没有符合当前筛选条件的${label}`,
      }
    : { message: `这里还没有${label}` };

  const position =
    activeNote.active === null
      ? undefined
      : {
          index:
            pageRecords.findIndex((item) => item.id === activeNote.active?.id) +
            1,
          total: pageRecords.length,
        };

  return (
    <>
      {children({
        actions: (
          <>
            <FilterButton
              active={notesFilter.active}
              label={`筛选${label}`}
              maxHeight="min(72vh, 620px)"
              onChange={setNotesFilterOpen}
              opened={notesFilterOpen}
              shortcut="S"
              width={288}
            >
              <NotesFilter
                categories={categories}
                categoryKeys={notesFilter.categoryKeys}
                date={notesFilter.date}
                groups={categoryGroups}
                keyword={notesFilter.keyword}
                onCategoryKeysChange={notesFilter.setCategoryKeys}
                onDateChange={notesFilter.setDate}
                onKeywordChange={notesFilter.setKeyword}
                onRangeChange={notesFilter.setRange}
                onReset={notesFilter.reset}
                range={notesFilter.range}
              />
            </FilterButton>
            {/* 列表设置：视图形态与分组展示，与另外三个笔记页同一套面板 */}
            <NotesSettings
              grouped={grouped.grouped}
              onGroupedChange={grouped.setGrouped}
              onOpenChange={setSettingsOpen}
              onViewChange={viewMode.setView}
              opened={settingsOpen}
              view={viewMode.view}
            />
          </>
        ),
        fill: true,
        onNavigateParent: gridTrail.canGoUp ? gridTrail.goToParent : undefined,
        onToggleFilter: () => setNotesFilterOpen(!notesFilterOpen),
        children: (
          <Stack className={styles.shell} gap="sm">
            {error !== null ? (
              <Alert color="red" title={`读取${label}失败`}>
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
                countUnit={countUnit}
                empty={gridEmpty}
                entries={gridEntries}
                folders={gridFolders}
                grouped={grouped.grouped}
                loading={listLoading}
                onOpenEntry={openGridRecord}
                onOpenFolder={gridTrail.openFolder}
                trail={gridTrail.trail}
                viewportRef={viewportRef}
              />
            ) : (
              <CollectionShell trail={gridTrail.trail}>
                <NotesTable
                  categoryLabels={categoryLabels}
                  collapsedGroups={collapsedGroups}
                  countUnit={countUnit}
                  dockedNoteKeys={noteDock.dockedNoteKeys}
                  emptyMessage={gridEmpty.message}
                  filtered={notesFilter.active}
                  folders={gridFolders}
                  groups={groups}
                  label={label}
                  loading={listLoading}
                  onOpen={openRecord}
                  onOpenFolder={gridTrail.openFolder}
                  onSort={sortBy}
                  onToggleDock={toggleRecordDock}
                  onToggleGroup={toggleGroup}
                  rows={levelRecords}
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
        body={activeNote.content}
        linkNotes={allRecords}
        loading={activeNote.loading}
        mastery={activeNote.mastery}
        notes={pageRecords}
        onClose={() => {
          activeNote.close();
          referenceStack.closeAll();
        }}
        onNext={pageRecords.length > 1 ? () => activeNote.step(1) : null}
        onOpen={openRecord}
        onOpenNote={referenceStack.open}
        onPrevious={pageRecords.length > 1 ? () => activeNote.step(-1) : null}
        onRefresh={activeNote.refresh}
        opened={activeNote.active !== null}
        position={position}
      />

      {/* 双链引用层栈：一层层叠在主预览之上，返回箭头收起栈顶这一层，底下各篇保留 */}
      {referenceStack.entries.map((entry) => (
        <NotePreviewModal
          active={entry.record}
          back={{ label: '返回上一篇', onClick: referenceStack.closeTop }}
          body={entry.body}
          key={entry.record.id}
          linkNotes={allRecords}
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
          standalone
        />
      ))}
    </>
  );
};

export default TechRecords;
