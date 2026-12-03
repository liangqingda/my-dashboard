/**
 * 程序坞里的视频预览窗：快照只带这一组视频的路径，名称、播放地址与封面在窗口里按路径补，
 * 恢复后照常播放与翻篇。
 *
 * 页面还挂着时优先用页面登记的回调，保留页面对删除的真实状态；
 * 页面不在时由窗口自己的后备能力接管截图、选目录、删除与改名：
 * 改名用文件页那扇 `RenameEntryModal`，改完列表与坞里那条快照一起换到新路径。
 * 外部打开始终有接口兜底（应用名随快照存），所以换页后仍能直接交给本地播放器。
 */

import { useMemo, useState } from 'react';

import { usePreviewDockActions } from '@/components/modals/PreviewDockActions/hooks/usePreviewDockActions';
import VideoPreviewModal from '@/components/modals/VideoPreviewModal';
import { useDockOptional } from '@/dock/hooks/useDock';

import DeleteEntryConfirm from '@/pages/Files/DeleteEntryConfirm';
import RenameEntryModal from '@/pages/Files/RenameEntryModal';

import { useDockWindowParked } from '../dock-window/motion-context';
import type { DockEntry, DockWindowProps } from '../types';
import { toDockVideoItems } from '../utils/dock-media';

import { useDockVideoActions } from './hooks/useDockVideoActions';

/** 收窄到视频条目：kind 判别后快照才是这一份 */
type VideoEntry = Extract<DockEntry, { kind: 'video-preview' }>;

const VideoWindowBody = ({
  entry,
  onRequestClose,
  resetSeq,
}: {
  entry: VideoEntry;
  onRequestClose: () => void;
  resetSeq: number;
}) => {
  const {
    activeId: initialId,
    items: snapshotItems,
    storageScope,
  } = entry.snapshot;

  /* 快照自带媒体项，首帧即就位：开窗动画不等取数 */

  const initialItems = useMemo(
    () => toDockVideoItems(snapshotItems),
    [snapshotItems],
  );
  const [activeId, setActiveId] = useState(initialId);
  const [switchTick, setSwitchTick] = useState(0);
  /** 自己那条解过一次就算热：切回它时用它把图标上的冷热标记恢复，不一直显示成「冷的」 */
  const [ownWarm, setOwnWarm] = useState(false);
  /* 收进坞里但没卸载：窗只是藏起来，`<video>` 留在原地等下次点开接着放 */
  const parked = useDockWindowParked();

  /*
   * 停泊表只缓存这颗图标自己快照里的视频：刚从停泊接回时，把翻到的其它视频装回自己那条。
   * render 期按上一轮 parked 状态校正（React 官方「按 prop 调整 state」写法），不走 effect；
   * 实例与弹窗外壳不重建，缓冲仍留在 DOM 里。
   */
  const [wasParked, setWasParked] = useState(parked);

  if (wasParked && !parked) {
    setWasParked(false);
    setActiveId(initialId);
  } else if (parked !== wasParked) {
    setWasParked(parked);
  }

  const dock = useDockOptional();
  const reportMediaReady = dock?.reportMediaReady;
  const dockActions = usePreviewDockActions();
  const pageActions = dockActions?.video;
  const externalApp = pageActions?.externalApp ?? entry.snapshot.externalApp;
  const fallback = useDockVideoActions({
    activeId,
    externalApp,
    initialItems,
    onRequestClose,
    setActiveId,
    setSwitchTick,
  });
  const blocked =
    dockActions?.blocked === true ||
    fallback.deleteConfirmOpen ||
    fallback.renameTarget !== null;
  /** 这颗图标快照自己那条：就绪标记只认它，翻到列表里别的视频不算「自己那条已就绪」 */
  const ownId = initialId;

  /*
   * 点回自己那颗图标：宿主不重挂窗口体（重挂就要新挂一支 `<video>`、文件从头再读一遍），
   * 只把内容装回快照——自己那条还是原来那支解码器，接着看，不出现「正在读取视频…」。
   * 装回去之后图标要亮回「已就绪」：这条本来就是热的，不必等媒体再上报一次。
   */
  const [lastReset, setLastReset] = useState(resetSeq);

  if (resetSeq !== lastReset) {
    setLastReset(resetSeq);
    setActiveId(initialId);
    setSwitchTick((tick) => tick + 1);

    if (ownWarm) {
      reportMediaReady?.(entry.id);
    }
  }

  return (
    <>
      <VideoPreviewModal
        activeId={activeId}
        blocked={blocked}
        dockId={entry.id}
        dockOrigin="dock"
        externalApp={externalApp}
        items={fallback.items}
        keepMounted={parked}
        onCapture={pageActions?.onCapture ?? fallback.onCapture}
        onClose={onRequestClose}
        onMediaReady={(source) => {
          /*
           * 锚点那条解码器不管当前展示哪一支都一直活着（双播放器），所以图标上的「已就绪」
           * 说的就是「点回来立刻能播」。翻到列表里别的视频时不能再打回未就绪——那正是
           * 「切一下热标识就没了」。
           */
          if (source === 'own') {
            setOwnWarm(true);
            reportMediaReady?.(entry.id);
          }
        }}
        onOpenExternal={pageActions?.onOpenExternal ?? fallback.onOpenExternal}
        onPickDir={pageActions?.onPickDir ?? fallback.onPickDir}
        onRequestDelete={pageActions?.onRequestDelete ?? fallback.onRequestDelete}
        onRequestEdit={pageActions?.onRequestEdit ?? fallback.onRequestEdit}
        onSelect={(id) => {
          setActiveId(id);
          setSwitchTick((tick) => tick + 1);

          if (id === ownId && ownWarm) {
            reportMediaReady?.(entry.id);
          }
        }}
        opened={!parked}
        storageScope={storageScope}
        switchTick={switchTick}
      />
      <DeleteEntryConfirm
        entry={fallback.deleteEntry}
        loading={fallback.deleteLoading}
        onCancel={fallback.cancelDelete}
        onConfirm={() => void fallback.confirmDelete()}
      />
      <RenameEntryModal
        entry={fallback.renameTarget}
        loading={fallback.renameLoading}
        onCancel={fallback.cancelRename}
        onCommit={fallback.commitRename}
      />
    </>
  );
};

const VideoWindow = ({ entry, onRequestClose, resetSeq }: DockWindowProps) =>
  entry.kind === 'video-preview' ? (
    <VideoWindowBody
      entry={entry}
      onRequestClose={onRequestClose}
      resetSeq={resetSeq}
    />
  ) : null;

export default VideoWindow;
