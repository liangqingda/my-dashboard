/**
 * 置物架页的瓦片图源：按文件页的封面档摆图——图片摆缩略图、视频摆中间一帧，
 * 或改摆所选播放器的图标（`@/utils/media-cover` 定的档位映射，两页同一份）。
 *
 * 为什么单开一个组件：缩略图要进视口才申请槽位、取不到要回落种类图标，这两件都是「每一格一个」的
 * 状态，放不进 `CollectionGrid`（那里只管盒子长什么样），也不能写在页面的 `map` 里（一格里三个 hook）；
 * 页面只给种类、路径与档位，图源与回落归这里。
 *
 * 种类图标铺满图源盒：架里条目少、图源大一点更好认，文件页「摆种类图标就把盒收成小方块」那一档
 * 不跟过来——那是给文件名腾行数的做法，这一页的名称本来就短。
 */

import { useState } from 'react';
import { useInViewport } from '@mantine/hooks';

import { useThumbImage } from '@/hooks/useThumbImage';
import { SHELF_KIND_ICON } from '@/shelf/constants';
import type { ShelfWindowKind } from '@/shelf/types';
import { cx } from '@/utils/cx';
import { coverUrlFor } from '@/utils/media-cover';
import type { MediaCoverSlot } from '@/utils/media-cover';

import styles from './index.scss';

type TileMediaProps = {
  /** 这一条的窗口种类：种类图标（含回落）按它取 */
  kind: ShelfWindowKind;
  /** 当前那一个文件的绝对路径（快照的 `activeId`）；没有封面的种类为 null */
  path: string | null;
  /** 封面档算出的图源档位；`null` 表示这一条没有封面可言，直接摆种类图标 */
  slot: MediaCoverSlot | null;
  /** 缩略图请求档位：按瓦片宽度换算，别让几片大瓦片都按最大档取图 */
  thumbSize: number;
  /** 外部播放器名：摆播放器图标时取的就是它的图标 */
  videoApp: string;
};

/** 置物架页一条瓦片的图源：缩略图 / 视频帧、播放器图标，或种类图标 */
const TileMedia = ({
  kind,
  path,
  slot,
  thumbSize,
  videoApp,
}: TileMediaProps) => {
  const Icon = SHELF_KIND_ICON[kind];
  /** 图源取不到（转码不出来 / 播放器没图标）后改摆种类图标，不再重试 */
  const [failed, setFailed] = useState(false);
  const url =
    failed || path === null || slot === null
      ? null
      : coverUrlFor(slot, { app: videoApp, path, thumbSize });

  /** 进视口才去排队：与文件页瓦片同一道闸门（同时最多两条在途），这一页也照排 */
  const { inViewport, ref: thumbRef } = useInViewport<HTMLImageElement>();
  const { onError, onLoad, src } = useThumbImage({
    enabled: inViewport,
    onFail: () => setFailed(true),
    url,
  });

  if (url === null) {
    return (
      <Icon
        aria-hidden="true"
        className={styles.kindIcon}
        stroke={1.2}
      />
    );
  }

  return (
    <img
      alt=""
      className={cx(styles.cover, slot === 'app-icon' && styles.appIcon)}
      decoding="async"
      draggable={false}
      onError={onError}
      onLoad={onLoad}
      ref={thumbRef}
      src={src}
    />
  );
};

export default TileMedia;
