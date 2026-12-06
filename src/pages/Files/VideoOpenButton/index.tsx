/**
 * 视频「用外部播放器打开」那颗操作按钮：图标是所选播放器的应用图标，动作是绕开预览弹窗直接交给外部应用。
 *
 * 它是 `EntryTileActions` 里的一员（网格 hover 组、表格操作列都走那一处），不再挂在媒体旁边——
 * 同一件事只有一份实现，也就不会出现「这颗离别的按钮老远」。
 */

import { useState } from 'react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import { videoAppIconUrl } from '@/utils/media-urls';

import type { VideoOpenButtonProps } from './types';

import styles from './index.scss';

/** 按钮里的图标尺寸：跟着 `sm` 档按钮走 */
const ICON_SIZE = 16;

const VideoOpenButton = ({
  app,
  name,
  onOpen,
  tipDark = false,
}: VideoOpenButtonProps) => {
  const [failed, setFailed] = useState(false);

  /** 取不到播放器图标就整颗不画：留给别的按钮，不留一个点不动的空位 */
  if (failed) {
    return null;
  }

  return (
    <FreeIconAction
      label={`用 ${app} 打开 ${name}`}
      onClick={(event) => {
        event.stopPropagation();
        onOpen();
      }}
      size="sm"
      tipDark={tipDark}
      tooltipLabel={`用 ${app} 打开`}
    >
      <img
        alt=""
        className={styles.icon}
        decoding="async"
        draggable={false}
        height={ICON_SIZE}
        onError={() => setFailed(true)}
        src={videoAppIconUrl(app)}
        width={ICON_SIZE}
      />
    </FreeIconAction>
  );
};

export default VideoOpenButton;
