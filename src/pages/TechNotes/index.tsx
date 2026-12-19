import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Group, Stack, Text } from '@mantine/core';

import FilterButton from '@/components/buttons/FilterButton';
import { useNoteDock } from '@/dock/hooks/useNoteDock';
import { useGroupCollapse } from '@/hooks/useGroupCollapse';
import { useTableSort } from '@/hooks/useTableSort';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { visibleGroupRows } from '@/utils/grouped-rows';
import { onPageRefresh } from '@/utils/page-refresh';
import type { TechRecord } from '@/utils/tech-notes';

import {
  DEFAULT_TECH_SORT,
  NOTES_STORAGE_SCOPE,
  TECH_SORT_DEFAULTS,
} from './constants';
import NotePreviewModal from './NotePreviewModal';
import NotesFilter from './NotesFilter';
import NotesSettings from './NotesSettings';
import NotesTable from './NotesTable';
import { useActiveNote } from './hooks/useActiveNote';
import { useNotesFilter } from './hooks/useNotesFilter';
import { useNotesGrouped } from './hooks/useNotesGrouped';
import { useTechNotes } from './hooks/useTechNotes';
import { clearNoteCache } from './utils/note-cache';
import {
  buildCategoryLabels,
  groupByCategory,
  sortRecords,
} from './utils/notes';

import styles from './index.scss';

/**
 * 技术笔记页：展示 learn-tech 的知识点原文，预览弹窗里可以归档 / 取消归档。
 *
 * 页面不改笔记正文：内容与索引都是记录仓库的产物，刷新只是重新取一次索引；
 * 「归档」是唯一写动作，经本机接口交给记录仓库自己的 `note.py` 改记录标记。
 */
const TechNotes = () => {
  const {
    categories,
    groups: categoryGroups,
    records,
    loading,
    error,
    refresh,
    reload,
  } = useTechNotes();

  // 页面标题栏的「刷新当前页面」：重新读取索引
  useEffect(() => onPageRefresh(reload), [reload]);

  // 离开页面清空正文缓存：切页回来重新读一次，免得与仓库里改过的内容对不上
  useEffect(() => clearNoteCache, []);

  /** 分类键 → 中文标题：清单缺失或没声明的分类用键名兜底，不让它静默消失 */
  const categoryLabels = useMemo(
    () => buildCategoryLabels(categories),
    [categories],
  );

  /** 列表筛选条件（关键词 + 时间范围 + 指定日期 + 分类）：条件持久化在 hook 里 */
  const notesFilter = useNotesFilter(categoryLabels);
  const [notesFilterOpen, setNotesFilterOpen] = useState(false);

  /** 分组显示偏好：记在 localStorage 里，默认平铺 */
  const grouped = useNotesGrouped();
  /** 段头折叠：会话内状态，分组时收起哪几段；收起的段不参与翻篇 */
  const { collapsedGroups, toggleGroup } = useGroupCollapse<string>();
  /** 列表设置弹层是否打开：由页面持有，关掉页面时不留一个悬着的弹层 */
  const [settingsOpen, setSettingsOpen] = useState(false);

  /** 表格排序：默认学习顺序升序；点同列反转、换列用该列自然默认 */
  const { sort, sortBy } = useTableSort(DEFAULT_TECH_SORT, TECH_SORT_DEFAULTS);

  /** 当前筛选后真正参与展示的记录：按表头排序，表格与预览翻篇都用这一份 */
  const visibleRecords = useMemo(
    () => sortRecords(notesFilter.apply(records), sort),
    [notesFilter, records, sort],
  );

  /** 分组显示时的表格分段：段序跟分类清单；关掉分组就是 null，表格按平铺渲染 */
  const groups = useMemo(
    () => (grouped.grouped ? groupByCategory(visibleRecords, categories) : null),
    [categories, grouped.grouped, visibleRecords],
  );

  /**
   * 屏幕上的行序：分组时按分段铺开（段头插在段与段之间），平铺时就是排序结果。
   * 收起的段不铺行——翻篇、计数与预览列表都按「看得见的那一份」走。
   */
  const pageRecords = useMemo(
    () => visibleGroupRows(visibleRecords, groups, collapsedGroups),
    [collapsedGroups, groups, visibleRecords],
  );

  /** 详情的开合、取正文与翻篇；归档写成功后重拉索引，让列表徽标跟上 */
  const activeNote = useActiveNote({ notes: pageRecords, onMastered: reload });
  /** 正文双链点开的引用笔记：独立一层叠在主预览之上，关上层回到当前这一篇 */
  const referenceNote = useActiveNote({
    notes: pageRecords,
    onMastered: reload,
  });

  /** 列表行的程序坞能力：与预览窗 header 同一份判据（`useNoteDock`） */
  const noteDock = useNoteDock(NOTES_STORAGE_SCOPE);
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

  const position =
    activeNote.active === null
      ? undefined
      : {
          index: pageRecords.findIndex(
            (item) => item.id === activeNote.active?.id,
          ) + 1,
          total: pageRecords.length,
        };

  return (
    <>
      <MenuContentLayout
        actions={
          <>
            <FilterButton
              active={notesFilter.active}
              label="筛选笔记"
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
            {/* 列表设置：分组展示，与英语笔记页那颗齿轮同一套弹层面板 */}
            <NotesSettings
              grouped={grouped.grouped}
              onGroupedChange={grouped.setGrouped}
              onOpenChange={setSettingsOpen}
              opened={settingsOpen}
            />
          </>
        }
        fill
        onToggleFilter={() => setNotesFilterOpen(!notesFilterOpen)}
        title="技术方案"
      >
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

          <NotesTable
            categoryLabels={categoryLabels}
            collapsedGroups={collapsedGroups}
            dockedNoteKeys={noteDock.dockedNoteKeys}
            filtered={notesFilter.active}
            groups={groups}
            loading={loading}
            onOpen={openRecord}
            onSort={sortBy}
            onToggleDock={toggleRecordDock}
            onToggleGroup={toggleGroup}
            rows={visibleRecords}
            sort={sort}
            viewportRef={viewportRef}
          />
        </Stack>
      </MenuContentLayout>

      <NotePreviewModal
        active={activeNote.active}
        body={activeNote.content}
        linkNotes={records}
        loading={activeNote.loading}
        mastery={activeNote.mastery}
        notes={pageRecords}
        onClose={activeNote.close}
        onNext={pageRecords.length > 1 ? () => activeNote.step(1) : null}
        onOpen={openRecord}
        onOpenNote={referenceNote.open}
        onPrevious={pageRecords.length > 1 ? () => activeNote.step(-1) : null}
        onRefresh={activeNote.refresh}
        opened={activeNote.active !== null}
        position={position}
      />

      {/* 双链引用层：叠在主预览之上，返回箭头收起这一层，底下那篇保留 */}
      <NotePreviewModal
        active={referenceNote.active}
        back={{ label: '返回上一篇', onClick: referenceNote.close }}
        body={referenceNote.content}
        linkNotes={records}
        loading={referenceNote.loading}
        mastery={referenceNote.mastery}
        notes={pageRecords}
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

export default TechNotes;
