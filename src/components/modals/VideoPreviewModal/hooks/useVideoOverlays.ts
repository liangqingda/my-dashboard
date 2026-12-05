/**
 * 这一扇视频预览窗的「业务弹层」状态：设置面板、选集，以及选集快捷键的时序。
 *
 * 三件事收在一起，是因为它们互相牵着：
 * - `overlayOpen` 是它们的并集，播放器据此决定点画面只收弹层、不切播放；
 * - 选集快捷键（`L`）不能同一帧硬开列表：控制栏藏着时那颗「选集」按钮只是透明度为 0，
 *   先 `pending` 顶一下并集把控制栏亮出来，等它淡入落位再开列表，列表才看得出从哪儿长出来；
 *   控制栏此刻亮没亮由 `FreeVideo` 回报（`onControlsVisibleChange`）；
 * - 点画面收弹层时三者一起收，待开的列表也取消，不然它会在收完之后冒出来。
 */

import {
  useCallback,
  useState,
} from 'react';

import { CONTROLS_REVEAL_DURATION } from '@/components/file-preview/FreeVideo/constants';
import { useDeferredListToggle } from '@/components/modals/FreeModal/hooks/useDeferredListToggle';

type UseVideoOverlaysOptions = {
  /** 窗开着才让快捷键时序跑：关窗时清掉待开的列表 */
  opened: boolean;
};

export const useVideoOverlays = ({ opened }: UseVideoOverlaysOptions) => {
  /** 设置面板是否展开：开着手动隐藏 header、并收掉整组快捷键 */
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** 选集弹层是否展开 */
  const [episodeOpen, setEpisodeOpen] = useState(false);
  /** 选集快捷键的第一阶段：先把控制栏亮出来（列表还没开） */
  const [listPending, setListPending] = useState(false);
  /** 控制栏此刻是否可见（`FreeVideo` 回报）：已经亮着就直接开列表，不白等一个过渡 */
  const [chromeVisible, setChromeVisible] = useState(false);

  /** 收掉「先亮控制栏」这个待开状态：落位 / 取消时都走这里 */
  const endListReveal = useCallback(() => setListPending(false), []);

  const { cancel, toggle: toggleEpisodeList } = useDeferredListToggle({
    chromeHidden: !chromeVisible,
    delay: CONTROLS_REVEAL_DURATION,
    enabled: opened,
    endReveal: endListReveal,
    onToggle: () => setEpisodeOpen((prev) => !prev),
    revealChrome: () => setListPending(true),
  });

  /** 点画面收弹层：设置面板与选集一起收掉，待开的列表一并取消 */
  const closeOverlay = useCallback(() => {
    setSettingsOpen(false);
    setEpisodeOpen(false);
    cancel();
  }, [cancel]);

  return {
    closeOverlay,
    episodeOpen,
    /** 控制栏显隐回报：原样挂给 `FreeVideo` */
    onControlsVisibleChange: setChromeVisible,
    /** 任一业务弹层开着（含「先亮控制栏」这一下）：点画面只收弹层、不切播放 */
    overlayOpen: settingsOpen || episodeOpen || listPending,
    setEpisodeOpen,
    setSettingsOpen,
    settingsOpen,
    toggleEpisodeList,
  };
};
