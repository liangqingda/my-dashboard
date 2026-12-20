import { useMemo, useState } from 'react';
import { UnstyledButton } from '@mantine/core';

import FilterButton from '@/components/buttons/FilterButton';
import { createNoteLink } from '@/components/modals/MarkdownPreviewModal';
import CollectionGrid from '@/components/panels/CollectionGrid';
import type { CollectionEntry } from '@/components/panels/CollectionGrid/types';
import CollectionShell from '@/components/panels/CollectionShell';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { isLocalCapable } from '@/utils/app-mode';
import { cx } from '@/utils/cx';
import { formatDateTime } from '@/utils/format';
import { isoMs } from '@/utils/group-recency';

import { MASTERED_GROUP_KEY, NOTES_STORAGE_SCOPE } from './constants';
import NotesBoard from './NotesBoard';
import NotesFilter from './NotesFilter';
import NotesSettings from './NotesSettings';
import NotesTable from './NotesTable';
import NotePreviewModal from './NotePreviewModal';
import { useNotesPageState } from './hooks/useNotesPageState';
import {
  getNoteRelativePath,
  splitNoteName,
  stripCategoryPrefix,
} from './utils/notes';

import styles from './index.scss';

/** 英语笔记页：把 notes 下的笔记按分类分列展示，整页不滚动。 */
const English = () => {
  const state = useNotesPageState();
  const {
    activeNote,
    collapsedGroups,
    dockedNoteKeys,
    error,
    grouped,
    gridTrail,
    groups,
    loading,
    notesFilter,
    notesFilterOpen,
    pageNotes,
    plan,
    previewFilter,
    previewMinimized,
    restoring,
    rows,
    scopeNotes,
    sort,
    sortBy,
    toggleGroup,
    toggleNoteDock,
    viewMode,
    visibleColumns,
  } = state;
  const canEdit = isLocalCapable() && activeNote.content !== null;
  /** 列表加载态：数据还没到，或地址栏恢复还没落定——落定前列表按首屏骨架对待，别先铺出来再被弹窗盖住 */
  const listLoading = loading || restoring;
  /** 列表设置弹层是否打开：由页面持有，切视图时不留下一个悬着的弹层 */
  const [settingsOpen, setSettingsOpen] = useState(false);

  /**
   * 网格里这一层的条目：文件名（去掉重复的分类前缀）+ 更新时间；
   * 不在「已归档」那一格时在末行补一句「已归档」——格名已经写着「已归档」的地方不再重复。
   * 悬停可复制这篇的相对路径、收进 / 移出程序坞，与表格行尾、看板行尾那两颗同一份口径。
   * 分组展示时按「笔记 / 已归档」切段，与「已归档」那一列同一套判据。
   */
  const gridEntries = useMemo<CollectionEntry[]>(
    () =>
      gridTrail.node.entries.map((note) => {
        const { base, extension } = splitNoteName(note.name);

        return {
          group: note.mastered
            ? { key: 'archived', label: '已归档' }
            : { key: 'note', label: '笔记' },
          tag:
            note.mastered && gridTrail.node.key !== MASTERED_GROUP_KEY
              ? { label: '已归档', color: 'teal' }
              : undefined,
          copy: { label: '复制相对路径', text: getNoteRelativePath(note.name) },
          dock: {
            docked: dockedNoteKeys.has(note.name),
            onToggle: (sourceEl) => toggleNoteDock(note.name, sourceEl),
          },
          key: note.name,
          meta: formatDateTime(note.updatedAt) || undefined,
          title: `${stripCategoryPrefix(base, note.categoryKey)}${extension}`,
          updatedMs: isoMs(note.updatedAt),
        };
      }),
    [dockedNoteKeys, gridTrail.node, toggleNoteDock],
  );

  /** 网格空态：筛过没有与这一层本来就没有，说法分开 */
  const gridEmpty = notesFilter.active
    ? {
        description: '换个关键词或放宽时间 / 分类条件再试',
        message: '没有符合当前筛选条件的笔记',
      }
    : { message: '这里还没有笔记' };

  return (
    <>
      <MenuContentLayout
        actions={
          <>
            {/* 筛选图标按钮：与预览弹窗的筛选同一个组件，弹层里换成本页的筛选项 */}
            <FilterButton
              active={notesFilter.active}
              label="筛选笔记"
              onChange={state.setNotesFilterOpen}
              opened={notesFilterOpen}
              shortcut="S"
              width={288}
            >
              <NotesFilter
                categories={plan.columns}
                categoryKeys={notesFilter.categoryKeys}
                date={notesFilter.date}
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
        }
        fill
        onNavigateParent={
          viewMode.view !== 'board' && gridTrail.canGoUp
            ? gridTrail.goToParent
            : undefined
        }
        onToggleFilter={() => state.setNotesFilterOpen(!notesFilterOpen)}
        title="英语笔记"
      >
        {error ? (
          <div className={styles.errorBar}>
            <span className={styles.errorText}>{error}</span>
            <UnstyledButton
              className={styles.retry}
              onClick={state.refresh}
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
              columns={visibleColumns}
              dockedNoteKeys={dockedNoteKeys}
              error={error}
              filtered={notesFilter.active}
              loading={listLoading}
              onOpen={state.openPreview}
              onToggleDock={toggleNoteDock}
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
                collapsedGroups={collapsedGroups}
                countUnit="篇"
                dockedNoteKeys={dockedNoteKeys}
                filtered={notesFilter.active}
                folders={gridTrail.node.folders}
                groups={groups}
                loading={listLoading}
                onOpen={state.openPreview}
                onOpenFolder={gridTrail.openFolder}
                onSort={sortBy}
                onToggleDock={toggleNoteDock}
                onToggleGroup={toggleGroup}
                rows={rows}
                sort={sort}
              />
            </CollectionShell>
          </div>
        ) : null}

        {viewMode.mounted.grid ? (
          <div
            className={cx(
              styles.pane,
              viewMode.view !== 'grid' && styles.hiddenPane,
            )}
          >
            <CollectionGrid
              countUnit="篇"
              empty={gridEmpty}
              entries={gridEntries}
              folders={gridTrail.node.folders}
              grouped={grouped.grouped}
              loading={listLoading}
              onOpenEntry={state.openPreview}
              onOpenFolder={gridTrail.openFolder}
              trail={gridTrail.trail}
            />
          </div>
        ) : null}
      </MenuContentLayout>

      <NotePreviewModal
        active={activeNote.active}
        body={activeNote.content}
        filter={previewFilter}
        linkNotes={state.notes}
        loading={activeNote.loading}
        mastery={activeNote.mastery}
        notes={pageNotes}
        onClose={state.closePreview}
        onMinimize={state.minimizePreview}
        onNext={scopeNotes.length > 1 ? () => state.step(1) : null}
        onOpen={state.openFromDocuments}
        onOpenNote={state.referenceNote.open}
        onPrevious={scopeNotes.length > 1 ? () => state.step(-1) : null}
        onRefresh={canEdit ? activeNote.refresh : null}
        onSave={canEdit ? activeNote.save : undefined}
        opened={activeNote.active !== null && !previewMinimized}
        position={
          activeNote.active && scopeNotes.length > 0 && state.activeIndex >= 0
            ? { index: state.activeIndex + 1, total: scopeNotes.length }
            : undefined
        }
        /*
         * 引用层的去处：收进程序坞后页面这扇只是隐藏，引用层若仍开在页面上，
         * 会被铺满的坞窗整个盖住（点了双链看起来没反应）。所以把它交给坞窗渲染。
         */
        reference={
          state.referenceNote.active === null
            ? undefined
            : {
                back: {
                  label: '返回上一篇',
                  onClick: state.referenceNote.close,
                },
                filter: previewFilter,
                loading: state.referenceNote.loading,
                markdown: state.referenceNote.content,
                /* 命中范围是全部笔记：筛选只决定展示哪些行，不改变能打开哪几篇 */
                noteLink: createNoteLink(
                  state.notes,
                  (note) => note.recordId,
                  (note) => state.referenceNote.open(note.name),
                ),
                onRefresh: state.referenceNote.refresh,
                relativePath: getNoteRelativePath(
                  state.referenceNote.active.name,
                ),
                storageScope: NOTES_STORAGE_SCOPE,
                title: state.referenceNote.active.name,
              }
        }
        remove={canEdit ? activeNote.remove : undefined}
      />

      {/* 双链引用层：页面自己显示时叠在主预览之上；收在坞里时由坞窗画同一层（见上面的 reference） */}
      <NotePreviewModal
        active={state.referenceNote.active}
        back={{ label: '返回上一篇', onClick: state.referenceNote.close }}
        body={state.referenceNote.content}
        filter={previewFilter}
        linkNotes={state.notes}
        loading={state.referenceNote.loading}
        mastery={state.referenceNote.mastery}
        notes={pageNotes}
        onClose={state.referenceNote.close}
        onMinimize={state.minimizePreview}
        onNext={null}
        onOpen={state.referenceNote.open}
        onOpenNote={state.referenceNote.open}
        onPrevious={null}
        onRefresh={state.referenceNote.refresh}
        onSave={undefined}
        opened={state.referenceNote.active !== null && !previewMinimized}
        position={undefined}
        remove={undefined}
        standalone
      />
    </>
  );
};

export default English;
