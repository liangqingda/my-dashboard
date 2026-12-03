import DeleteEntryConfirm from '../DeleteEntryConfirm';
import DragMoveModal from '../DragMoveModal';
import EjectVolumeConfirm from '../EjectVolumeConfirm';
import RenameEntryModal from '../RenameEntryModal';
import SiteBackgroundConfirm from '../SiteBackgroundConfirm';
import UninstallAppConfirm from '../UninstallAppConfirm';
import UsageTopModal from '../UsageTopModal';
import VolumeBusyConfirm from '../VolumeBusyConfirm';
import WallpaperConfirm from '../WallpaperConfirm';

import type { FilesModalsProps } from './types';

/**
 * 文件页的业务弹窗层：删除 / 推出外接盘（含被占用时的第二次确认）/ 卸载应用 / 改名 /
 * 设为桌面墙纸 / 设为网站背景。
 * 只负责把页面层 hook 的状态接到对应弹窗上，顺序与互斥由页面（预览层会锁这几扇确认窗）保证；
 * 拖拽移动弹窗跟着拖拽开合，不是用户点出来的。
 */
const FilesModals = ({
  appUninstall,
  deleteState,
  entryActions,
  favorites,
  onCreateFolder,
  onPickDir,
  onPreviewImage,
  onPreviewVideo,
  siteBackground,
  usageTop,
  volumeEject,
  wallpaper,
}: FilesModalsProps) => (
  <>
    <DragMoveModal
      dragMove={entryActions.dragMove}
      favorites={favorites}
      onCreateFolder={onCreateFolder}
      onPickDir={onPickDir}
      onPreview={(file) =>
        file.category === 'image' ? onPreviewImage(file) : onPreviewVideo(file)
      }
    />

    <DeleteEntryConfirm
      entry={deleteState.deletingEntry}
      loading={deleteState.deleteLoading}
      onCancel={deleteState.cancelDelete}
      onConfirm={() => void deleteState.confirmDelete()}
    />

    {/* 第一次确认在盘被占用时让位给占用清单那扇窗：两扇不一齐开着 */}
    <EjectVolumeConfirm
      loading={volumeEject.ejecting}
      onCancel={volumeEject.cancel}
      onConfirm={() => void volumeEject.confirm()}
      volume={volumeEject.busy === null ? volumeEject.target : null}
    />

    <VolumeBusyConfirm
      busy={volumeEject.busy}
      loading={volumeEject.ejecting}
      onCancel={volumeEject.cancel}
      onConfirm={() => void volumeEject.confirmKill()}
      volume={volumeEject.target}
    />

    <UninstallAppConfirm
      app={appUninstall.app}
      loadingReport={appUninstall.loadingReport}
      onCancel={appUninstall.cancel}
      onConfirm={() => void appUninstall.confirm()}
      report={appUninstall.report}
      reportError={appUninstall.reportError}
      uninstalling={appUninstall.uninstalling}
    />

    <RenameEntryModal
      entry={entryActions.renamingEntry}
      key={entryActions.renamingEntry?.path ?? 'none'}
      loading={entryActions.renameLoading}
      onCancel={entryActions.closeRename}
      onCommit={(name) => {
        if (entryActions.renamingEntry !== null) {
          void entryActions.renameCommit(entryActions.renamingEntry.path, name);
        }
      }}
    />

    <WallpaperConfirm
      loading={wallpaper.loading}
      onCancel={wallpaper.cancel}
      onConfirm={() => void wallpaper.confirm()}
      request={wallpaper.request}
    />

    <SiteBackgroundConfirm
      onCancel={siteBackground.cancel}
      onConfirm={siteBackground.confirm}
      request={siteBackground.request}
    />

    <UsageTopModal
      error={usageTop.error}
      items={usageTop.items}
      kind={usageTop.kind}
      loading={usageTop.loading}
      onClose={usageTop.close}
    />
  </>
);

export default FilesModals;
