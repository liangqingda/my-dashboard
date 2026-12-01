/**
 * 相册里的一块瓦片：方形缩略图 + 文件名 + 日期。
 *
 * 图片走 `/api/files/thumb`，视频用 QuickLook 抽的那一帧做封面并叠一个播放角标；
 * 取不到缩略图回落到图片占位图标，不拖垮条目本身。点击只把条目交回页面，预览归弹窗。
 *
 * 瓦片 `memo` 住：相册上千条，预览开关只改页面状态，不该让每一条都重跑一遍渲染。
 */

import { memo, useState } from 'react';
import { Tooltip, UnstyledButton } from '@mantine/core';
import { useInViewport } from '@mantine/hooks';
import { IconCloudDownload, IconPhoto, IconPlayerPlay } from '@tabler/icons-react';

import TileVeil from '@/components/feedback/TileVeil';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { useThumbImage } from '@/hooks/useThumbImage';
import { formatDate } from '@/utils/format';
import { fileThumbUrl } from '@/utils/media-urls';

import type { AlbumTileProps } from './types';

import styles from './index.scss';

/** 角标图标尺寸 */
const BADGE_ICON_SIZE = 13;

/** 云端角标的说明：没下载原片时，瓦片上的只是低清预览 */
const CLOUD_HINT = '原片在 iCloud，这里显示的是低清预览';

/** 云端视频的说明：点开会先问一句，下载完再播 */
const CLOUD_VIDEO_HINT = '原片在 iCloud，点开会先下载再播放';

const AlbumTile = memo(
  ({ item, onOpen, veilOpacity }: AlbumTileProps) => {
    /** 离屏瓦片先不排缩略图，滚进视口再申请槽位（与文件页同一套限流） */
    const { inViewport, ref } = useInViewport<HTMLButtonElement>();
    /** 缩略图加载失败：回落到占位图标 */
    const [failed, setFailed] = useState(false);
    const { onError, onLoad, src } = useThumbImage({
      enabled: inViewport,
      onFail: () => setFailed(true),
      url: fileThumbUrl(item.path),
    });

    return (
      <UnstyledButton
        className={styles.tile}
        onClick={() => onOpen(item)}
        ref={ref}
        type="button"
      >
        <span className={styles.media}>
          {!failed && src !== undefined ? (
            <img
              alt=""
              className={styles.thumb}
              decoding="async"
              draggable={false}
              onError={onError}
              onLoad={onLoad}
              src={src}
            />
          ) : (
            <IconPhoto className={styles.placeholder} size={28} stroke={1.6} />
          )}

          <TileVeil opacity={veilOpacity} />

          {item.local ? null : (
            <Tooltip
              label={item.kind === 'video' ? CLOUD_VIDEO_HINT : CLOUD_HINT}
              withArrow
            >
              <span className={styles.cloudBadge}>
                <IconCloudDownload
                  aria-hidden="true"
                  size={BADGE_ICON_SIZE}
                  stroke={1.7}
                />
              </span>
            </Tooltip>
          )}

          {item.kind === 'video' ? (
            <span className={styles.badge}>
              <IconPlayerPlay size={BADGE_ICON_SIZE} stroke={1.9} />
            </span>
          ) : null}
        </span>

        <FreeTruncatedText
          className={styles.name}
          ellipsis="end"
          text={item.name}
        />
        <span className={styles.meta}>{formatDate(item.takenMs)}</span>
      </UnstyledButton>
    );
  },
);

export default AlbumTile;
