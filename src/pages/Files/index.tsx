/**
 * 文件浏览页：按 macOS 目录网格展示本机指定目录下的子文件夹、应用包与文件，不限文件类型；
 * 应用包按一条应用展示（真实图标 + 卸载入口），不当作可进入的文件夹。
 * 网格与表格（名称 / 类别 / 操作三列）两种展示形式在设置面板外观组里切换，结果记在 localStorage。
 * 设置面板可开启按类型分组成段（文件夹 / 应用 / 视频 / 图片 / PDF / Markdown / 其它，对齐 macOS 访达分组），
 * 段标题整行可点折叠收起；默认平铺，分组偏好持久化，折叠状态只留在会话内。
 * 点文件夹进入下一层，面包屑回退，`⌘↑` 回上一级；可收藏常用目录，在收藏面板里点选直达；
 * 拖起任一条目会打开移动弹窗（设置里可改成一直接拖：不开弹窗，拖到列表里的文件夹松手即移入；
 * 目标自己在待拖拽区时这一格是禁用落点）：全屏逐层挑目标文件夹，面包屑换层，松手没落成移动就把条目留在手里；
 * 弹窗 header 有收藏当前层 / 新建文件夹 / 选本地目录三颗按钮（都走页面同一套流程），
 * 弹窗里这批条目平铺成待拖拽区，图标按条目类型换、图 / 视频可点开预览。
 * 网格里用 ⌘ / Shift + 点击（或待拖拽区已经非空时直接点）把条目攒进待拖拽区，
 * 瓦片 hover 另有「加入 / 移出待拖拽区」一颗，不必按修饰键也能攒批；
 * 它是页面左侧贴在侧栏右缘的一列（外壳按 `leadingInset` 给正文让位）：正文整体被推到它右边，
 * 不浮在内容上；两种侧栏宽度下这一列都是 184px，开合时只挪它自己。
 * 攒下东西后点条目只做「加入 / 移除」，整批搬走归待拖拽区底部的「拖拽全部」按钮，
 * 「选择全部 / 取消」也在那条底部条上（面板本身不再是拖拽热区）。
 * 两扇预览各有一颗「加入 / 移出待拖拽区」（图片在 header、视频在控制栏）：看大图或看视频时
 * 不用回网格按修饰键点，也能把当前这条收进这一批、或再点一次撤出去；那一下只弹一条提示，
 * 待拖拽区等关掉预览才浮出来（它比弹窗高一层，露出来会压住画面）。
 * 标题栏筛选面板支持按名称关键词过滤与按类型勾选，取消勾选的类型连同对应文件夹一起隐藏。
 * 列表只列摘要；点视频条目会在弹窗里播放（设置里可改成交给外部播放器），
 * 点图片条目会在同形的弹窗里预览，两者的翻篇与列表点选都基于当前目录的同类列表
 * （图片的列表收在 header 的图片列表弹层里，视频另有截图）。
 * 点 Markdown 条目用内置 Markdown 预览弹窗读正文（翻篇同样基于当前目录的 Markdown 列表）；
 * 其余文本类文件（源码 / 配置 / 文本，即列表摘要里 `editorOpenable` 的那些）点一下交给 VSCode，
 * hover 时提前说明「点击通过 VSCode 打开」。
 * 应用 hover 后右上角给卸载按钮，二次确认里先列清要删的残留，确认后由中间件删整包并清理缓存 / 配置 / 数据。
 * 目录读取走 Vite 中间件，仅开发模式可用。
 * 标题行右侧按「数值在哪一层」各显示一条：存储、内存、交换、压缩、压力，
 * 悬停标签看口径；当前目录在外接盘上时，连同那块盘的可用空间一起显示。
 * 设置里可以给这一页加安全锁：设了密码并开启后，每次进入都先弹一扇关不掉的密码窗，对上才进。
 * 状态编排见 `hooks/useFilesPageState`，本组件只做数据拼装与排布。
 */

import { useMemo } from 'react';
import { Stack } from '@mantine/core';

import { useDock } from '@/dock/hooks/useDock';
import {
  imageDockDraft,
  imageDockId,
  videoDockDraft,
  videoDockId,
} from '@/dock/utils/dock-content';
import MenuContentLayout from '@/layouts/MenuContentLayout';
import { pickDirPath } from '@/utils/pick-dir';

import { FILES_STORAGE_SCOPE } from './constants';
import DirBreadcrumb from './DirBreadcrumb';
import FilesActions from './FilesActions';
import FilesDragLayers from './FilesDragLayers';
import FilesEntries from './FilesEntries';
import FilesLockGate from './FilesLockGate';
import FilesOverlays from './FilesOverlays';
import FilesStates from './FilesStates';
import PendingTray from './PendingTray';
import { collectDockedMediaPaths } from './utils/dock';
import { describeSpaceStats } from './utils/space-stats';
import { useFilesPageState } from './hooks/useFilesPageState';
import type { FileEntry } from './types';

import styles from './index.scss';

const Files = () => {
  const dock = useDock();
  const state = useFilesPageState();
  const {
    appUninstall,
    collapsedGroups,
    currentDir,
    currentEntry,
    deletingEntry,
    drag,
    emptyFiltered,
    emptyText,
    error,
    errorTitle,
    favorites,
    favoritesHook,
    filterActions,
    fixedColumns,
    goToDir,
    handlePickDir,
    handleSelectAll,
    imagePreview,
    isFavorite,
    isGridView,
    keyword,
    launchApp,
    launchingPath,
    list,
    listing,
    loading,
    loadingFolder,
    locked,
    markdownPreview,
    moveFavorite,
    navigateParent,
    openFolder,
    openImage,
    openInFinder,
    openInVSCode,
    openMarkdown,
    openPanel,
    selectedCategories,
    openVideo,
    openVideoExternal,
    pending,
    pendingPaths,
    picking,
    refresh,
    removeFavorite,
    requestDelete,
    settings,
    toggleFavorite,
    toggleGroup,
    togglePinnedFavorite,
    togglePanel,
    entryActions,
    entryDelete,
    unlock,
    videoPreview,
    videoApp,
    videoThumbStyle,
    imageThumbStyle,
    view,
    volumeEject,
    wallpaper,
    siteBackground,
  } = state;

  /**
   * 预览已经收在程序坞里的媒体路径：瓦片 hover 时那颗按钮据此换成「从程序坞移除」，
   * 不再对着同一条重复「加入程序坞」。
   */
  const dockedMediaPaths = useMemo(
    () => collectDockedMediaPaths(dock.entries),
    [dock.entries],
  );

  /**
   * 瓦片上的「加入程序坞」：不打开预览，直接把当前目录的同类文件路径与这一条的快照
   * 交给程序坞；恢复出来仍是完整预览，能继续翻篇（名称与地址由坞窗按路径重建）。
   */
  const sendFileToDock = (file: FileEntry, sourceEl: HTMLElement | null) => {
    if (file.category === 'image') {
      dock.collect(
        imageDockDraft({
          activeId: file.path,
          items: imagePreview.items,
          storageScope: FILES_STORAGE_SCOPE,
          title: file.name,
        }),
        sourceEl,
      );

      return;
    }

    if (file.category === 'video') {
      dock.collect(
        videoDockDraft({
          activeId: file.path,
          items: videoPreview.items,
          storageScope: FILES_STORAGE_SCOPE,
          title: file.name,
        }),
        sourceEl,
      );
    }
  };

  /**
   * 瓦片上的「从程序坞移除」：这条的预览已经在坞里，点它就是删掉对应条目；
   * 条目 id 与加入时同一套拼法，不另写一份。
   */
  const removeFileFromDock = (file: FileEntry) => {
    if (file.category === 'image') {
      dock.remove(imageDockId(FILES_STORAGE_SCOPE, file.path));

      return;
    }

    if (file.category === 'video') {
      dock.remove(videoDockId(FILES_STORAGE_SCOPE, file.path));
    }
  };

  /** 瓦片 / 表格行的「设为桌面墙纸」：只带上名字与路径，确认层问一句再动手 */
  const requestWallpaper = (file: FileEntry) =>
    wallpaper.requestWallpaper({ name: file.name, path: file.path });

  /** 瓦片 / 表格行的「设为网站背景」：只写本站设置，不碰系统桌面，确认层问一句 */
  const requestSiteBackground = (file: FileEntry) =>
    siteBackground.requestSiteBackground({ name: file.name, path: file.path });

  /** 预览弹窗（图片 / 视频 / Markdown）开着：待拖拽区只藏不展示，露出来会压在画面上 */
  const previewOpen =
    imagePreview.activeId !== null ||
    videoPreview.activeId !== null ||
    markdownPreview.activeId !== null;

  /** 安全锁开着、密码也设了：本次停留还没输对，就只给那一扇密码窗 */
  if (locked) {
    return <FilesLockGate onUnlock={unlock} />;
  }

  return (
    <MenuContentLayout
      actions={
        <FilesActions
          canEject={volumeEject.canEject}
          createDisabled={currentEntry === null}
          ejecting={volumeEject.ejecting}
          favoriteDisabled={currentEntry === null}
          favorites={favorites}
          isFavorite={currentEntry !== null && isFavorite(currentEntry.path)}
          keyword={keyword}
          loading={loading}
          onCreateFolder={entryActions.createEntry}
          onEject={volumeEject.requestEject}
          onKeywordChange={state.setKeyword}
          onMoveFavorite={moveFavorite}
          onOpenFavorite={goToDir}
          onPanelChange={state.setOpenPanel}
          onPickDir={handlePickDir}
          onRemoveFavorite={removeFavorite}
          onSelectedCategoriesChange={filterActions.changeSelectedCategories}
          onToggleFavorite={() => {
            if (currentEntry !== null) {
              toggleFavorite(currentEntry);
            }
          }}
          onTogglePinnedFavorite={togglePinnedFavorite}
          onTypeFilterModeChange={filterActions.changeFilterMode}
          onViewModeChange={state.setView}
          openPanel={openPanel}
          picking={picking}
          selectedCategories={selectedCategories}
          settings={settings}
          typeFilterMode={settings.filterMode}
          view={view}
        />
      }
      fill
      leadingInset={pending.active}
      onEscape={pending.active ? pending.clear : undefined}
      onNavigateParent={navigateParent}
      onSpace={pending.active ? pending.clear : undefined}
      onToggleFavorites={() => togglePanel('favorites')}
      onToggleFilter={() => togglePanel('filter')}
      stats={describeSpaceStats(
        listing?.space ?? null,
        listing?.memory ?? null,
      )}
      title="文件"
    >
      {/* 待拖拽区：盖住侧栏那一列的固定面板，`leadingInset` 让正文避开它多探出来的那一段 */}
      <PendingTray
        armed={pending.trayDrag !== null}
        closed={!pending.active}
        dragAllDisabled={drag.dragAllDisabled}
        entries={pending.entries}
        hidden={entryActions.dragMove.session !== null || previewOpen}
        onClear={pending.clear}
        onDragAll={drag.handleDragAll}
        onDragEnd={drag.handleDragEnd}
        onDropPaths={drag.handleTrayDrop}
        onRemove={pending.remove}
        onSelectAll={handleSelectAll}
        placeholderPath={pending.flight?.entry.path ?? null}
      />

      <FilesDragLayers
        dragEntries={drag.dragEntries}
        dragImage={drag.dragImage}
        entryActions={entryActions}
        pending={pending}
      />

      <Stack className={styles.shell} gap="sm">
        {/* 批量状态（待拖拽区非空）下一旦起拖，松手落在其它任何地方都要收掉） */}
        <DirBreadcrumb currentDir={currentDir} onNavigate={goToDir} />

        <FilesStates
          error={error}
          errorTitle={errorTitle}
          gridSkeleton={list.showGridSkeleton}
          onRetry={refresh}
          prompt={list.showPrompt}
          tableSkeleton={list.showTableSkeleton}
          tileWidth={settings.tileWidth}
        />

        {/* 两种形态都自己滚：纵向滚动条浮在内容之上，右侧只让出滚动条窄轨——
            滚动条贴着窗口右缘，列表右缘与标题栏按钮对齐（见 `docs/pages.md`） */}
        {listing !== null && !list.showSkeleton ? (
          <FilesEntries
            apps={list.visibleApps}
            collapsedGroups={collapsedGroups}
            dockedMediaPaths={dockedMediaPaths}
            dragPaths={drag.dragPaths}
            dropBlockedPath={drag.dropBlockedPath}
            dropTarget={drag.dropTarget}
            emptyFiltered={emptyFiltered}
            emptyText={emptyText}
            files={list.visibleFiles}
            fixedColumns={fixedColumns}
            folderProgress={drag.folderProgress}
            folders={list.visibleFolders}
            grouped={settings.grouped}
            imageThumbStyle={imageThumbStyle}
            isGridView={isGridView}
            launchingApp={launchingPath}
            loading={loading}
            loadingFolder={loadingFolder}
            onDragEnd={drag.handleDragEnd}
            onDragLeaveFolder={drag.handleDragLeaveFolder}
            onDragOverFolder={drag.handleDragOverFolder}
            onDragStartEntry={drag.handleListDragStart}
            onDropBlank={drag.handleDropBlank}
            onDropFolder={drag.handleDropFolder}
            onEditEntry={entryActions.editEntry}
            onMinimizeFileToDock={sendFileToDock}
            onOpenApp={launchApp}
            onOpenExternalVideo={openVideoExternal}
            onOpenFolder={openFolder}
            onOpenImage={openImage}
            onOpenInEditor={openInVSCode}
            onOpenInFinder={openInFinder}
            onOpenMarkdown={openMarkdown}
            onOpenVideo={openVideo}
            onRemoveFileFromDock={removeFileFromDock}
            onRequestDeleteEntry={requestDelete}
            onRequestUninstallApp={appUninstall.requestUninstall}
            onSelectRange={pending.selectRange}
            onSetSiteBackground={requestSiteBackground}
            onSetWallpaper={requestWallpaper}
            onToggleGroup={toggleGroup}
            onTogglePending={pending.toggle}
            pendingActive={pending.active}
            pendingPaths={pendingPaths}
            rows={list.rows}
            tileWidth={settings.tileWidth}
            tipsOff={entryActions.dragMove.dragActive}
            videoApp={videoApp}
            videoThumbStyle={videoThumbStyle}
          />
        ) : null}
      </Stack>

      <FilesOverlays
        modals={{
          appUninstall,
          deleteEntry: entryDelete,
          entryActions,
          favorites: favoritesHook,
          onCreateFolder: (dir) => void entryActions.createEntryIn(dir),
          onPickDir: pickDirPath,
          onPreviewImage: openImage,
          onPreviewVideo: openVideo,
          volumeEject,
          wallpaper,
          siteBackground,
        }}
        preview={{
          blocked: deletingEntry !== null,
          image: imagePreview,
          markdown: markdownPreview,
          onRequestDelete: requestDelete,
          video: videoPreview,
          videoApp,
        }}
      />
    </MenuContentLayout>
  );
};

export default Files;
