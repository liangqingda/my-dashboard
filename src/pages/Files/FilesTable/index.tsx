/**
 * 目录表格：一行一个条目，三列「名称 / 类别 / 操作」，所有条目按修改时间新的在前。
 * 行可拖拽（应用除外，移动 .app 会破坏系统登记），文件夹行是放置目标；
 * 操作列的按钮与网格瓦片同一套、同一份判定（都交给 `EntryTileActions` 按 `entry` 派生），
 * 应用只有卸载一项；视频「用 xx 打开」跟名称走（`VideoOpenBadge`），其余按钮站操作列。
 * 表格外观（边框、表头吸顶、行 hover）由 `FreeTable` 统一给，这里只管列宽与内容。
 * 有打开去处的条目整行可点（与名称单元格同一份判定，见 `utils/entry-open`）：行内边距、
 * 类别格、操作列空白处点下去都算整行，不是只有名称那一截。
 * 分组模式下按类型切成纵向分段，段的先后按各段内最新修改时间倒序，段标题整行可点折叠，行内垂直居中、水平靠左。
 */

import type { DragEvent, MouseEvent } from 'react';
import { memo, useMemo } from 'react';

import FreeEmpty from '@/components/feedback/FreeEmpty';
import FreeTable from '@/components/tables/FreeTable';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { cx } from '@/utils/cx';
import GroupHeader from '@/components/panels/GroupHeader';

import EntryTileActions from '../EntryTileActions';
import TableNameCell from '../TableNameCell';
import {
  ENTRY_GROUP_LABELS,
  ENTRY_KIND_LABELS,
  FILE_CATEGORY_LABELS,
} from '../constants';
import type { FileEntry, FilesRow, FolderEntry } from '../types';
import { useBlankDrop } from '../hooks/useBlankDrop';
import { entryCanOpen, entryClickIntent } from '../utils/entry-click';
import { writeDragPayload } from '../utils/drag-image';
import { entryOf, groupRowsByType } from '../utils/entries-view';
import { rowOpenAction } from '../utils/entry-open';
import { prefetchVideoHead } from '../utils/video-prefetch';

import type { FilesTableProps } from './types';

import styles from './index.scss';

/** 落点禁用的说明：它自己在待拖拽区里，拖进去等于原地打转（与网格同一句话） */
const BLOCKED_HINT = '在待拖拽区里，不能放';

/** 类别列文案：文件夹 / 应用沿用类型名，文件落到细分分类 */
const categoryLabel = (row: FilesRow): string => {
  if (row.kind === 'folder') {
    return ENTRY_KIND_LABELS.folder;
  }

  if (row.kind === 'app') {
    return ENTRY_KIND_LABELS.app;
  }

  return FILE_CATEGORY_LABELS[row.file.category];
};

/** 攒批只收文件夹与文件：应用整包移动会破坏系统登记，不进待拖拽区 */
const pendingTargetOf = (row: FilesRow): FileEntry | FolderEntry | null => {
  if (row.kind === 'app') {
    return null;
  }

  return row.kind === 'folder' ? row.folder : row.file;
};

const FilesTable = memo(
  ({
    collapsedGroups,
    dragPaths,
    dropBlockedPath,
    dropTarget,
    shelvedMediaPaths,
    emptyFiltered = false,
    emptyText,
    folderProgress,
    grouped,
    launchingApp,
    listLoading,
    loadingFolder,
    onDragEnd,
    onDragLeaveFolder,
    onDragOverFolder,
    onDragStartEntry,
    onDropBlank,
    onDropFolder,
    onEditEntry,
    onMinimizeFileToShelf,
    onOpenApp,
    onOpenExternalVideo,
    onOpenFolder,
    onOpenImage,
    onOpenInEditor,
    onOpenInFinder,
    onOpenMarkdown,
    onOpenVideo,
    onRemoveFileFromShelf,
    onRequestDeleteEntry,
    onRequestUninstallApp,
    onSelectRange,
    onSetSiteBackground,
    onSetWallpaper,
    selectOrder,
    onToggleGroup,
    onTogglePending,
    pendingActive,
    pendingPaths,
    rows,
    tipsOff,
    videoApp,
  }: FilesTableProps) => {
    /** 空白处落手＝搬进当前这一层（与网格共用一套判定） */
    const blank = useBlankDrop(onDropBlank);

    /** 选中态按路径查：列表转 Set 一次，免得每行都 `includes` */
    const pendingSet = useMemo(() => new Set(pendingPaths), [pendingPaths]);
    /** 点行时按路径反查条目本体（应用不参与多选） */
    const byPath = useMemo(() => {
      const map = new Map<string, FileEntry | FolderEntry>();

      for (const row of rows) {
        if (row.kind === 'folder') {
          map.set(row.folder.path, row.folder);
        } else if (row.kind === 'file') {
          map.set(row.file.path, row.file);
        }
      }

      return map;
    }, [rows]);

    /** 分组模式：按类型归段，段的先后按各段最新修改时间倒序，空组已丢掉 */
    const groups = useMemo(
      () => (grouped ? groupRowsByType(rows) : []),
      [grouped, rows],
    );

    /** 空态行：跨列铺满整张表，分组模式没有类别列只跨两列 */
    const emptyBody = emptyText === null ? null : (
      <FreeTable.Tbody>
        <FreeTable.Tr className={styles.emptyRow}>
          <FreeTable.Td colSpan={grouped ? 2 : 3}>
            <FreeEmpty
              icon={emptyFiltered ? 'searchOff' : 'inbox'}
              message={emptyText}
            />
          </FreeTable.Td>
        </FreeTable.Tr>
      </FreeTable.Tbody>
    );

    /**
     * 待拖拽区非空（或带 ⌘ / Shift）时，点在行上就是加入 / 移出：
     * 在容器捕获阶段拦下，行里那些「打开文件夹 / 预览」的按钮就不会跟着响应。
     */
    const handleClickCapture = (event: MouseEvent<HTMLDivElement>) => {
      const { target } = event;

      // 用 `Element`：行里的类型图标是 SVG，点图标时目标不是 HTML 元素
      if (target instanceof Element && target.closest('[data-tile-actions]') !== null) {
        return;
      }

      const row = target instanceof Element ? target.closest('[data-entry-path]') : null;

      if (!(row instanceof HTMLElement) || row.dataset.entryPath === undefined) {
        return;
      }

      const entry = byPath.get(row.dataset.entryPath);

      if (entry === undefined) {
        return;
      }

      /*
       * ⌘＝打开（能打开的那几类）；Shift＝连选；待拖拽区非空时普通点击＝加入 / 移除。
       * `open` / `ignore` 都不拦事件，交给行 / 名称格上那颗 onClick。
       */
      const intent = entryClickIntent(event, entryCanOpen(entry), pendingActive);

      if (intent === 'ignore' || intent === 'open') {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      if (intent === 'range') {
        onSelectRange(selectOrder, entry.path);

        return;
      }

      onTogglePending(entry, row.getBoundingClientRect());
    };

    const renderRow = (row: FilesRow) => {
      const entry = entryOf(row);
      const isFolder = row.kind === 'folder';
      const isApp = row.kind === 'app';
      const dragging = !isApp && dragPaths.includes(entry.path);
      /**
       * 整行的打开去处：与名称单元格共用 `utils/entry-open` 那一份判定，
       * 行内边距、类别格、操作列空白处点下去都算整行——没有打开去处的条目（压缩包、PDF）
       * 不给整行热区，光标也不变成手型。操作列的按钮各自 `stopPropagation`，不会连开两次。
       * 正在打开的那个文件夹整行先不接第二手：名称按钮的 `disabled` 只挡得住按钮自己，
       * 整行热区绕得过去，不拦就会把同一层请求再发一次。
       */
      const open =
        isFolder && listLoading && loadingFolder === entry.path
          ? undefined
          : rowOpenAction(row, {
              onOpenApp,
              onOpenFolder,
              onOpenImage,
              onOpenInEditor,
              onOpenMarkdown,
              onOpenVideo,
            });
      /**
       * 文件行才可能带媒体动作：这里只把文件本体递下去，
       * 图片 / 视频 / 系统应用该有哪几颗按钮由 `EntryTileActions` 按 `entry` 派生，本行不判分类
       */
      const file = row.kind === 'file' ? row.file : null;
      const dropActive = isFolder && dropTarget === entry.path;
      /** 它自己在待拖拽区里：这一行不接这一手，与网格同一口径 */
      const dropBlocked = isFolder && dropBlockedPath === entry.path;
      /** 这一行就是这次搬家的落点：`done / total` 直接画在行里 */
      const receivingProgress =
        isFolder &&
        folderProgress !== null &&
        folderProgress.targetDir === entry.path
          ? folderProgress
          : null;
      /** 类别列这一段：禁用的落点先说不能放，其次才是搬家进度，其余给分类名 */
      let categoryText = categoryLabel(row);

      if (receivingProgress !== null) {
        categoryText = `正在移动 ${receivingProgress.done}/${receivingProgress.total}`;
      }

      if (dropBlocked) {
        categoryText = BLOCKED_HINT;
      }

      /** 待拖拽那颗按钮要条目本体（应用没有这一颗） */
      const pendingTarget = pendingTargetOf(row);

      let onEdit: (() => void) | undefined;
      let onRequestDelete: () => void;
      /** 文件夹的外部入口：交给 VSCode 或在访达里打开；应用包没有这两个去处 */
      let onOpenFolderInEditor: (() => void) | undefined;
      let onOpenFolderInFinder: (() => void) | undefined;

      if (row.kind === 'app') {
        onRequestDelete = () => onRequestUninstallApp(row.app);
      } else {
        const editable = row.kind === 'folder' ? row.folder : row.file;

        onEdit = () => onEditEntry(editable);
        onRequestDelete = () => onRequestDeleteEntry(editable.path);

        if (row.kind === 'folder') {
          const { folder } = row;

          onOpenFolderInEditor = () => onOpenInEditor(folder);
          onOpenFolderInFinder = () => onOpenInFinder(folder);
        }
      }

      return (
        <FreeTable.Tr
          className={cx(
            open !== undefined && styles.clickable,
            dragging && styles.dragging,
            dropActive && styles.dropActive,
            dropBlocked && styles.dropBlocked,
            receivingProgress !== null && styles.receiving,
            pendingSet.has(entry.path) && styles.pending,
          )}
          data-content-anchor={isApp ? undefined : entry.path}
          data-entry-path={isApp ? undefined : entry.path}
          draggable={!isApp}
          key={entry.path}
          onClick={open}
          onDragEnd={onDragEnd}
          onDragLeave={
            isFolder ? () => onDragLeaveFolder(entry.path) : undefined
          }
          onDragOver={
            isFolder
              ? (event: DragEvent<HTMLTableRowElement>) =>
                  onDragOverFolder(entry.path, event)
              : undefined
          }
          onDragStart={(event) => {
            /* 应用不是拖拽源（整包移动会破坏系统登记），这里只是把类型收窄回来 */
            if (row.kind === 'app') {
              return;
            }

            writeDragPayload(event.dataTransfer, [entry.path]);
            onDragStartEntry(row.kind === 'folder' ? row.folder : row.file);
          }}
          onDrop={isFolder ? () => onDropFolder(entry.path) : undefined}
          onMouseEnter={
            row.kind === 'file' && row.file.category === 'video'
              ? () => prefetchVideoHead(row.file.path)
              : undefined
          }
        >
          <FreeTable.Td className={styles.nameWidth}>
            <TableNameCell
              launchingApp={launchingApp}
              listLoading={listLoading}
              loadingFolder={loadingFolder}
              onOpenApp={onOpenApp}
              onOpenFolder={onOpenFolder}
              onOpenImage={onOpenImage}
              onOpenInEditor={onOpenInEditor}
              onOpenMarkdown={onOpenMarkdown}
              onOpenVideo={onOpenVideo}
              row={row}
              tipsOff={tipsOff}
            />
          </FreeTable.Td>
          {!grouped && (
            <FreeTable.Td className={styles.kindWidth}>
              <FreeTruncatedText
                className={styles.kind}
                ellipsis="end"
                lines={2}
                text={categoryText}
              />
            </FreeTable.Td>
          )}
          <FreeTable.ActionTd className={styles.actionWidth}>
            <FreeTable.ActionGroup>
              <EntryTileActions
                bare
                entry={entry}
                externalApp={videoApp}
                onEdit={onEdit}
                onMinimizeToShelf={
                  file === null
                    ? undefined
                    : (sourceEl) => onMinimizeFileToShelf(file, sourceEl)
                }
                onOpenExternal={
                  file === null ? undefined : () => onOpenExternalVideo(file.path)
                }
                onOpenFolderInEditor={onOpenFolderInEditor}
                onOpenFolderInFinder={onOpenFolderInFinder}
                onRemoveFromShelf={
                  file === null ? undefined : () => onRemoveFileFromShelf(file)
                }
                onRequestDelete={onRequestDelete}
                onSetSiteBackground={
                  file === null ? undefined : () => onSetSiteBackground(file)
                }
                onSetWallpaper={
                  file === null ? undefined : () => onSetWallpaper(file)
                }
                onTogglePending={
                  pendingTarget === null
                    ? undefined
                    : (sourceEl) => {
                        if (sourceEl === null) {
                          return;
                        }

                        onTogglePending(
                          pendingTarget,
                          sourceEl.getBoundingClientRect(),
                        );
                      }
                }
                onlyPending={pendingActive}
                pending={pendingSet.has(entry.path)}
                shelved={file !== null && shelvedMediaPaths.has(file.path)}
              />
            </FreeTable.ActionGroup>
          </FreeTable.ActionTd>
        </FreeTable.Tr>
      );
    };

    return (
      <div
        className={cx(styles.tableFrame, blank.blankOver && styles.blankActive)}
        onClickCapture={handleClickCapture}
        {...blank.handlers}
      >
        {blank.blankOver ? (
          <span className={styles.blankHint}>松开即移入当前目录</span>
        ) : null}
        <FreeTable layout="fixed" stickyGroups={grouped}>
          <FreeTable.Thead>
            <FreeTable.Tr>
              <FreeTable.Th className={styles.nameWidth} scope="col">名称</FreeTable.Th>
              {!grouped && (
                <FreeTable.Th className={styles.kindWidth} scope="col">
                  类别
                </FreeTable.Th>
              )}
              <FreeTable.ActionTh className={styles.actionWidth} scope="col">
                操作
              </FreeTable.ActionTh>
            </FreeTable.Tr>
          </FreeTable.Thead>
          {emptyBody ??
            (grouped ? (
              groups.map((group) => {
                const collapsed = collapsedGroups.has(group.key);

                return (
                  /* 一段一个组体：悬浮段内任意行，段头跟着变主色（与文件页网格同一口径） */
                  <FreeTable.GroupBody key={group.key}>
                    <FreeTable.Tr
                      className={styles.groupRow}
                      onClick={() => onToggleGroup(group.key)}
                    >
                      <FreeTable.Td colSpan={2}>
                        <GroupHeader
                          collapsed={collapsed}
                          label={ENTRY_GROUP_LABELS[group.key]}
                          onToggle={() => onToggleGroup(group.key)}
                        />
                      </FreeTable.Td>
                    </FreeTable.Tr>
                    {collapsed ? null : group.entries.map(renderRow)}
                  </FreeTable.GroupBody>
                );
              })
            ) : (
              <FreeTable.Tbody>{rows.map(renderRow)}</FreeTable.Tbody>
            ))}
        </FreeTable>
      </div>
    );
  },
);

export default FilesTable;
