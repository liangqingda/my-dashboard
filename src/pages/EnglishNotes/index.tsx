import { useState } from 'react';
import { UnstyledButton } from '@mantine/core';
import { IconLayoutGrid, IconLayoutList } from '@tabler/icons-react';

import FilterButton from '@/components/buttons/FilterButton';
import FreeIconAction from '@/components/buttons/FreeIconAction';
import { createNoteLink } from '@/components/modals/MarkdownPreviewModal';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { isLocalCapable } from '@/utils/app-mode';
import { cx } from '@/utils/cx';

import { NOTES_STORAGE_SCOPE } from './constants';
import NotesBoard from './NotesBoard';
import NotesFilter from './NotesFilter';
import NotesSettings from './NotesSettings';
import NotesTable from './NotesTable';
import NotePreviewModal from './NotePreviewModal';
import { useNotesPageState } from './hooks/useNotesPageState';
import { getNoteRelativePath } from './utils/notes';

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
    toggleNoteDock,
    viewMode,
    visibleColumns,
  } = state;
  const canEdit = isLocalCapable() && activeNote.content !== null;
  /** 列表设置弹层是否打开：由页面持有，切视图时不留下一个悬着的弹层 */
  const [settingsOpen, setSettingsOpen] = useState(false);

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
            <FreeIconAction
              label={viewMode.isBoardView ? '切换为表格形式' : '切换为分列看板'}
              onClick={viewMode.toggle}
            >
              {viewMode.isBoardView ? (
                <IconLayoutGrid size={16} stroke={1.9} />
              ) : (
                <IconLayoutList size={16} stroke={1.9} />
              )}
            </FreeIconAction>
            {/* 列表设置：分组显示等列表现偏好，与文件页那颗齿轮同一套弹层面板 */}
            <NotesSettings
              grouped={grouped.grouped}
              onGroupedChange={grouped.setGrouped}
              onOpenChange={setSettingsOpen}
              opened={settingsOpen}
            />
          </>
        }
        fill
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
          <div className={cx(styles.pane, !viewMode.isBoardView && styles.hiddenPane)}>
            <NotesBoard
              columns={visibleColumns}
              dockedNoteKeys={dockedNoteKeys}
              error={error}
              filtered={notesFilter.active}
              loading={loading}
              onOpen={state.openPreview}
              onToggleDock={toggleNoteDock}
            />
          </div>
        ) : null}

        {viewMode.mounted.table ? (
          <div className={cx(styles.pane, viewMode.isBoardView && styles.hiddenPane)}>
            <NotesTable
              collapsedGroups={collapsedGroups}
              dockedNoteKeys={dockedNoteKeys}
              filtered={notesFilter.active}
              groups={groups}
              loading={loading}
              onOpen={state.openPreview}
              onSort={sortBy}
              onToggleDock={toggleNoteDock}
              onToggleGroup={toggleGroup}
              rows={rows}
              sort={sort}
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
