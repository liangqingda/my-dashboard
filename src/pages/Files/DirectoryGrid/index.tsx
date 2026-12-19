import type { CSSProperties, ReactNode, TransitionEvent } from 'react';
import { useMemo } from 'react';

import { useGroupBodyAnimation } from '@/hooks/useGroupBodyAnimation';
import { cx } from '@/utils/cx';
import { thumbSizeFor } from '@/utils/thumb-size';
import FreeEmpty from '@/components/feedback/FreeEmpty';
import GroupHeader from '@/components/panels/GroupHeader';

import { useBlankDrop } from '../hooks/useBlankDrop';
import { useGridEntryClick } from '../hooks/useGridEntryClick';
import { useVideoDurations } from '../hooks/useVideoDurations';
import AppTile from '../AppTile';
import { ENTRY_GROUP_LABELS, TILE_GRID_GAP } from '../constants';
import type {
  AppEntry,
  EntryGroupKey,
  FileEntry,
  FilesRow,
  FolderEntry,
} from '../types';
import FileTile from '../FileTile';
import FolderTile from '../FolderTile';
import { groupRowsByType } from '../utils/entries-view';
import { filePreviewAction } from '../utils/entry-open';
import { isAppFolder } from '../utils/files';
import { tileIconSize } from '../utils/tile-metrics';

import type { DirectoryGridProps } from './types';

import styles from './index.scss';

/**
 * 目录网格：所有条目按修改时间新的在前铺开（文件夹 / 应用 / 文件混在一起比），
 * 自适应列宽铺满内容区。
 * 改名统一走弹窗，不改动网格位置；文件夹与文件可拖拽，文件夹是放置目标；
 * 应用可点击打开、也可卸载，不参与拖拽移动。拖拽落在空白处不触发移动，等同取消。
 * 条目数量已经整份在客户端，不做分页或虚拟滚动（见 `docs/pages.md`）。
 *
 * 分组模式下按类型切成纵向分段，段的先后按各段最新修改时间倒序，每段带一条分组标题，
 * 点标题整行切换展开 / 收起（收起有高度过渡），段与段之间用分割线隔开；
 * 分组开关在设置面板里，默认分组。
 *
 * 多选（待拖拽区）在容器捕获阶段统一接住：带 ⌘ / Shift，或待拖拽区已非空时，
 * 点条目变成加入 / 移除，并拦住瓦片原本的打开行为。
 */

const DirectoryGrid = ({
  collapsedGroups,
  dockedMediaPaths,
  dragPaths,
  dropBlockedPath,
  dropTarget,
  emptyFiltered,
  emptyText,
  folderProgress,
  files,
  fixedColumns,
  grouped,
  loading,
  loadingFolder,
  onDragEnd,
  onDragLeaveFolder,
  onDragOverFolder,
  onDragStartEntry,
  onDropBlank,
  onDropFolder,
  onEditEntry,
  onMinimizeFileToDock,
  onOpenApp,
  onOpenExternalVideo,
  onOpenFolder,
  onOpenImage,
  onOpenInEditor,
  onOpenInFinder,
  onOpenMarkdown,
  onOpenVideo,
  onRemoveFileFromDock,
  onRequestDeleteEntry,
  onRequestUninstallApp,
  onSelectRange,
  selectOrder,
  onSetSiteBackground,
  onSetWallpaper,
  onToggleGroup,
  onTogglePending,
  pendingActive,
  pendingPaths,
  rows,
  launchingApp,
  tileWidth,
  tipsOff,
  videoApp,
  videoThumbStyle,
  imageThumbStyle,
}: DirectoryGridProps) => {
  /** 缩略图取哪一档跟着瓦片宽度走：小瓦片不按 512 取图，少解像素就是少占解码内存 */
  const thumbSize = thumbSizeFor(tileWidth);
  /** 这一层视频的时长：整层一次问完，瓦片只在体积旁边显示，不自己发请求 */
  const durations = useVideoDurations(files);
  /** 选中框要按路径查，列表转 Set 一次，免得每个瓦片都 `includes` 一遍 */
  const pendingSet = useMemo(() => new Set(pendingPaths), [pendingPaths]);
  /** 点条目时按路径反查条目本体：多选语义要的是完整条目，不是路径 */
  const byPath = useMemo(() => {
    const map = new Map<string, FolderEntry | FileEntry>();

    for (const row of rows) {
      if (row.kind === 'folder') {
        map.set(row.folder.path, row.folder);
      } else if (row.kind === 'file') {
        map.set(row.file.path, row.file);
      }
    }

    return map;
  }, [rows]);

  /** 分组段高度过渡：收起 / 展开按实测高度跑平滑动画，表格视图不走这里 */
  const groupBodyAnimation = useGroupBodyAnimation(collapsedGroups, onToggleGroup);

  /**
   * 这次搬家落在哪一格：只给命中的那一格递 `{ done, total }`，
   * 且对象按 `folderProgress` 缓存，免得每次渲染都把整网格的 `memo` 全部打穿。
   */
  const moveProgressByDir = useMemo(() => {
    if (folderProgress === null) {
      return new Map<string, { done: number; total: number }>();
    }

    return new Map([
      [
        folderProgress.targetDir,
        { done: folderProgress.done, total: folderProgress.total },
      ],
    ]);
  }, [folderProgress]);

  /** 空白处落手＝搬进当前这一层（与表格共用一套判定） */
  const blank = useBlankDrop(onDropBlank);

  /** 按类型归段：分组模式下每段一种类型，段的先后按段内最新修改时间倒序 */
  const rowGroups = useMemo(() => groupRowsByType(rows), [rows]);

  /** 瓦片点击选中 / 连选 / 进出待拖拽区的捕获逻辑 */
  const handleClickCapture = useGridEntryClick(
    byPath,
    pendingActive,
    selectOrder,
    onSelectRange,
    onTogglePending,
  );

  const renderFolderTile = (folder: FolderEntry) => (
    <FolderTile
      dragging={dragPaths.includes(folder.path)}
      dropActive={dropTarget === folder.path}
      dropBlocked={dropBlockedPath === folder.path}
      folder={folder}
      hideActions={pendingActive}
      iconSize={
        fixedColumns || isAppFolder(folder) ? tileIconSize() : undefined
      }
      key={folder.path}
      loading={loading && loadingFolder === folder.path}
      onDragEnd={onDragEnd}
      onDragLeave={() => onDragLeaveFolder(folder.path)}
      onDragOver={(event) => onDragOverFolder(folder.path, event)}
      onDragStartEntry={() => onDragStartEntry(folder)}
      onDrop={() => onDropFolder(folder.path)}
      onEdit={() => onEditEntry(folder)}
      onOpen={onOpenFolder}
      onOpenInEditor={() => onOpenInEditor(folder)}
      onOpenInFinder={() => onOpenInFinder(folder)}
      onRequestDelete={() => onRequestDeleteEntry(folder.path)}
      onTogglePending={(sourceEl) =>
        onTogglePending(folder, sourceEl?.getBoundingClientRect())
      }
      pending={pendingSet.has(folder.path)}
      progress={moveProgressByDir.get(folder.path) ?? null}
      tipOff={tipsOff}
    />
  );

  const renderAppTile = (app: AppEntry) => (
    <AppTile
      app={app}
      key={app.path}
      launching={launchingApp === app.path}
      onOpen={() => onOpenApp(app)}
      onRequestUninstall={() => onRequestUninstallApp(app)}
      tipOff={tipsOff}
    />
  );

  const renderFileTile = (file: FileEntry) => (
    <FileTile
      docked={dockedMediaPaths.has(file.path)}
      dragging={dragPaths.includes(file.path)}
      durationSeconds={durations.get(file.path) ?? null}
      file={file}
      hideActions={pendingActive}
      imageThumbStyle={imageThumbStyle}
      key={file.path}
      onDragEnd={onDragEnd}
      onDragStartEntry={() => onDragStartEntry(file)}
      onEdit={() => onEditEntry(file)}
      onMinimizeToDock={(sourceEl) => onMinimizeFileToDock(file, sourceEl)}
      onOpen={filePreviewAction(file, {
          onOpenImage,
          onOpenMarkdown,
          onOpenVideo,
        })}
      onOpenExternal={onOpenExternalVideo}
      onOpenInEditor={
        file.editorOpenable ? () => onOpenInEditor(file) : undefined
      }
      onRemoveFromDock={() => onRemoveFileFromDock(file)}
      onRequestDelete={() => onRequestDeleteEntry(file.path)}
      onSetSiteBackground={() => onSetSiteBackground(file)}
      onSetWallpaper={() => onSetWallpaper(file)}
      onTogglePending={(sourceEl) =>
        onTogglePending(file, sourceEl?.getBoundingClientRect())
      }
      pending={pendingSet.has(file.path)}
      thumbSize={thumbSize}
      tipOff={tipsOff}
      videoApp={videoApp}
      videoThumbStyle={videoThumbStyle}
    />
  );

  /** 一行对应一张瓦片：类型只决定用哪种瓦片，不参与先后 */
  const renderRowTile = (row: FilesRow) => {
    switch (row.kind) {
      case 'folder':
        return renderFolderTile(row.folder);
      case 'app':
        return renderAppTile(row.app);
      case 'file':
        return renderFileTile(row.file);
    }
  };

  /** 只认高度过渡结束，避免层内其它属性的 transitionend 误触发提交 */
  const handleBodyTransitionEnd =
    (key: EntryGroupKey) => (event: TransitionEvent<HTMLDivElement>) => {
      if (event.propertyName === 'max-height') {
        groupBodyAnimation.onBodyTransitionEnd(key);
      }
    };

  /** 一个分组段：标题整行可折叠，段内瓦片走网格列宽规则 */
  const renderGroup = (key: EntryGroupKey, tiles: ReactNode, count: number) => {
    if (count === 0) {
      return null;
    }

    const collapsed = collapsedGroups.has(key);

    return (
      <section
        className={cx(styles.group, collapsed && styles.groupCollapsed)}
        key={key}
      >
        <GroupHeader
          collapsed={collapsed}
          label={ENTRY_GROUP_LABELS[key]}
          onToggle={() => groupBodyAnimation.onToggleGroup(key)}
        />
        <div
          className={cx(styles.body, collapsed && styles.bodyCollapsed)}
          onTransitionEnd={handleBodyTransitionEnd(key)}
          ref={groupBodyAnimation.registerBody(key)}
          style={groupBodyAnimation.bodyStyle(key)}
        >
          <div className={styles.bodyInner}>
            <div className={cx(styles.grid, fixedColumns && styles.gridFixed)}>
              {tiles}
            </div>
          </div>
        </div>
      </section>
    );
  };

  const renderGrouped = () =>
    rowGroups.map((group) =>
      renderGroup(
        group.key,
        group.entries.map(renderRowTile),
        group.entries.length,
      ),
    );

  /**
   * 瓦片宽度交给 CSS 变量：分组模式下根容器不是网格，内层每段网格靠继承拿到同一个值。
   * 它只是列宽基准，列数由 `repeat(auto-fill, minmax(...))` 按容器宽度自己折、
   * 剩余宽度交给 `1fr` 均分铺满；不再用 js 量宽度算列数（口径见 `README.md` 的「尺寸口径」）。
   */
  const gridStyle = {
    '--tile-gap': `${TILE_GRID_GAP}px`,
    '--tile-width': `${tileWidth}px`,
  } as CSSProperties;

  return (
    <div
      className={cx(
        grouped
          ? styles.grouped
          : cx(styles.grid, fixedColumns && styles.gridFixed),
        blank.blankOver && styles.blankActive,
      )}
      onClickCapture={handleClickCapture}
      {...blank.handlers}
      style={gridStyle}
    >
      {emptyText === null ? null : (
        <FreeEmpty
          className={styles.emptyNote}
          icon={emptyFiltered ? 'searchOff' : 'inbox'}
          message={emptyText}
        />
      )}
      {blank.blankOver ? (
        <span className={styles.blankHint}>松开即移入当前目录</span>
      ) : null}
      {grouped ? renderGrouped() : rows.map(renderRowTile)}
    </div>
  );
};

export default DirectoryGrid;
