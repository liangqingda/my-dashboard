import { useState } from 'react';
import { UnstyledButton } from '@mantine/core';
import { IconLayoutGrid, IconLayoutList } from '@tabler/icons-react';

import FilterButton from '@/components/buttons/FilterButton';
import FreeIconAction from '@/components/buttons/FreeIconAction';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { isLocalCapable } from '@/utils/app-mode';
import { cx } from '@/utils/cx';

import NotesBoard from './NotesBoard';
import NotesFilter from './NotesFilter';
import NotesSettings from './NotesSettings';
import NotesTable from './NotesTable';
import NotePreviewModal from './NotePreviewModal';
import { useNotesPageState } from './hooks/useNotesPageState';

import styles from './index.scss';

/** 英语笔记页：把 learning-record-notes 下的笔记按分类分列展示，整页不滚动。 */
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
        remove={canEdit ? activeNote.remove : undefined}
      />

      {/* 双链引用层：叠在主预览之上，返回箭头收起这一层，底下那篇保留 */}
      <NotePreviewModal
        active={state.referenceNote.active}
        back={{ label: '返回上一篇', onClick: state.referenceNote.close }}
        body={state.referenceNote.content}
        filter={previewFilter}
        loading={state.referenceNote.loading}
        mastery={state.referenceNote.mastery}
        notes={pageNotes}
        onClose={state.referenceNote.close}
        onMinimize={state.minimizePreview}
        onNext={null}
        onOpen={state.referenceNote.open}
        onPrevious={null}
        onRefresh={state.referenceNote.refresh}
        onSave={undefined}
        opened={state.referenceNote.active !== null}
        position={undefined}
        remove={undefined}
        standalone
      />
    </>
  );
};

export default English;
