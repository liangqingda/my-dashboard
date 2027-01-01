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

import {
  ARCHIVED_SECTION_KEY,
  GROUP_COLLAPSE_STORAGE_KEY,
  MASTERED_GROUP_KEY,
  MASTERED_GROUP_LABEL,
  NOTE_GROUP,
  NOTES_STORAGE_SCOPE,
} from './constants';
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

/** 英语复习页：把 notes 下的笔记按分类分列展示，整页不滚动。 */
const EnglishReviewNotes = () => {
  const state = useNotesPageState();
  const {
    activeNote,
    collapsedGroups,
    shelvedNoteKeys,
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
    rows,
    scopeNotes,
    sort,
    sortBy,
    toggleGroup,
    toggleNoteShelf,
    viewMode,
    visibleColumns,
  } = state;
  const canEdit = isLocalCapable() && activeNote.content !== null;

  /** 正文双链按名命中后压栈打开：引用层回调只拿得到笔记名，在这里找回摘要记录 */
  const openReference = (name: string) => {
    const target = state.notes.find((note) => note.name === name);

    if (target !== undefined) {
      state.referenceStack.open(target);
    }
  };

  /** 列表加载态：数据还没到，先按首屏骨架对待，别铺空列表 */
  const listLoading = loading;
  /** 列表设置弹层是否打开：由页面持有，切视图时不留下一个悬着的弹层 */
  const [settingsOpen, setSettingsOpen] = useState(false);

  /**
   * 网格里这一层的条目：文件名（去掉重复的分类前缀）+ 更新时间；
   * 不在「已归档」那一格时在末行补一句「已归档」——格名已经写着「已归档」的地方不再重复。
   * 悬停可复制这篇的相对路径、收进 / 移出置物架，与表格行尾、看板行尾那两颗同一份口径。
   * 分组展示时按「Markdown / 已归档」切段，与「已归档」那一列同一套判据。
   */
  const gridEntries = useMemo<CollectionEntry[]>(
    () =>
      gridTrail.node.entries.map((note) => {
        const { base, extension } = splitNoteName(note.name);

        return {
          group: note.mastered
            ? { key: ARCHIVED_SECTION_KEY, label: MASTERED_GROUP_LABEL }
            : NOTE_GROUP,
          tag:
            note.mastered && gridTrail.node.key !== MASTERED_GROUP_KEY
              ? { label: '已归档', color: 'teal' }
              : undefined,
          airdrop: { source: 'english-notes', name: note.name },
          copy: { label: '复制相对路径', text: getNoteRelativePath(note.name) },
          shelf: {
            shelved: shelvedNoteKeys.has(note.name),
            onToggle: (sourceEl) => toggleNoteShelf(note.name, sourceEl),
          },
          key: note.name,
          meta: formatDateTime(note.updatedAt) || undefined,
          title: `${stripCategoryPrefix(base, note.categoryKey)}${extension}`,
          updatedMs: isoMs(note.updatedAt),
        };
      }),
    [shelvedNoteKeys, gridTrail.node, toggleNoteShelf],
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
        title="英语复习"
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
              error={error}
              filtered={notesFilter.active}
              loading={listLoading}
              onOpen={state.openPreview}
              onToggleShelf={toggleNoteShelf}
              shelvedNoteKeys={shelvedNoteKeys}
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
                filtered={notesFilter.active}
                folders={gridTrail.node.folders}
                groups={groups}
                loading={listLoading}
                onOpen={state.openPreview}
                onOpenFolder={gridTrail.openFolder}
                onSort={sortBy}
                onToggleGroup={toggleGroup}
                onToggleShelf={toggleNoteShelf}
                rows={rows}
                shelvedNoteKeys={shelvedNoteKeys}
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
              collapseStorageKey={GROUP_COLLAPSE_STORAGE_KEY}
              countUnit="篇"
              empty={gridEmpty}
              entries={gridEntries}
              folders={gridTrail.node.folders}
              groupKeyUniverse={state.groupKeyUniverse}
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
        onClose={() => {
          state.closePreview();
          state.referenceStack.closeAll();
        }}
        onMinimize={state.minimizePreview}
        onNext={scopeNotes.length > 1 ? () => state.step(1) : null}
        onOpen={state.openFromDocuments}
        onOpenNote={openReference}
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
         * 引用层的去处：收进置物架后页面这扇只是隐藏，引用层若仍开在页面上，
         * 会被铺满的架窗整个盖住（点了双链看起来没反应）。所以把栈顶这一层交给架窗渲染。
         */
        reference={
          state.referenceStack.top === undefined
            ? undefined
            : {
                back: {
                  label: '返回上一篇',
                  onClick: state.referenceStack.closeTop,
                },
                filter: previewFilter,
                loading: state.referenceStack.top.loading,
                markdown: state.referenceStack.top.content ?? '',
                /* 命中范围是全部笔记：筛选只决定展示哪些行，不改变能打开哪几篇 */
                noteLink: createNoteLink(
                  state.notes,
                  (note) => note.recordId,
                  (note) => state.referenceStack.open(note),
                ),
                onRefresh: state.referenceStack.refreshTop,
                relativePath: getNoteRelativePath(
                  state.referenceStack.top.record.name,
                ),
                storageScope: NOTES_STORAGE_SCOPE,
                title: state.referenceStack.top.record.name,
              }
        }
        remove={canEdit ? activeNote.remove : undefined}
      />

      {/* 双链引用层栈：一层层叠在主预览之上；页面自己显示时画各层，收在架里时由架窗画栈顶那层（见上面的 reference） */}
      {state.referenceStack.entries.map((entry) => (
        <NotePreviewModal
          active={entry.record}
          back={{ label: '返回上一篇', onClick: state.referenceStack.closeTop }}
          body={entry.content}
          filter={previewFilter}
          key={entry.record.name}
          linkNotes={state.notes}
          loading={entry.loading}
          notes={pageNotes}
          onClose={state.referenceStack.closeTop}
          onMinimize={state.minimizePreview}
          onNext={null}
          onOpen={state.openFromDocuments}
          onOpenNote={openReference}
          onPrevious={null}
          onRefresh={state.referenceStack.refreshTop}
          onSave={undefined}
          opened={!previewMinimized}
          position={undefined}
          remove={undefined}
          standalone
        />
      ))}
    </>
  );
};

export default EnglishReviewNotes;
