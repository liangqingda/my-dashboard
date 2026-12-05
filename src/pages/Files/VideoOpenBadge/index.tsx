/**
 * 「用外部播放器打开」那枚播放器图标：网格里缩在瓦片体积右侧（压在缩略图上），
 * 表格里跟在视频名称后面。两处同一个入口、同一个回调，只有当页给了 `onOpenExternal` 才画。
 *
 * 图标取所选播放器的应用图标，取不到就整颗不画——不留一个点不动的空位。
 */

import { useState } from 'react';
import type { MouseEvent } from 'react';
import { Tooltip, UnstyledButton } from '@mantine/core';

import { cx } from '@/utils/cx';
import { videoAppIconUrl } from '@/utils/media-urls';

import type { VideoOpenBadgeProps } from './types';

import styles from './index.scss';

const VideoOpenBadge = ({
  app,
  className,
  component = 'span',
  name,
  onOpen,
  size = 22,
}: VideoOpenBadgeProps) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return null;
  }

  return (
    <Tooltip label={`用 ${app} 打开`} withArrow>
      <UnstyledButton
        aria-label={`用 ${app} 打开 ${name}`}
        className={cx(styles.badge, className)}
        component={component}
        onClick={(event: MouseEvent<HTMLElement>) => {
          event.stopPropagation();
          onOpen();
        }}
      >
        <img
          alt=""
          className={styles.icon}
          decoding="async"
          draggable={false}
          height={size}
          loading="lazy"
          onError={() => setFailed(true)}
          src={videoAppIconUrl(app)}
          width={size}
        />
      </UnstyledButton>
    </Tooltip>
  );
};

export default VideoOpenBadge;
