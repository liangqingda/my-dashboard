/**
 * 视频预览窗口的置物架描述：目录与当前段都进快照，换页 / 刷新后仍能重开这一组视频。
 *
 * 与图片预览同形，多一张封面（`poster`）让恢复窗口先摆出缩略图而不是黑底。
 */

import type { FreeModalShelf } from '@/components/modals/FreeModal/types';
import { videoShelfId } from '@/shelf/utils/shelf-content';

import type { VideoPreviewItem } from '../types';

type VideoShelfOptions = {
  /** 当前条目 id */
  activeId: string;
  /** 当前不可收起（全屏 / 弹层 / 确认层开着） */
  disabled: boolean;
  /** 置物架窗口根节点 id（只有架窗传）：开合动画按它认窗，不参与「是否已收录」 */
  surfaceId?: string;
  /** 整个目录（顺序即翻篇顺序） */
  items: readonly VideoPreviewItem[];
  /** 这扇窗是谁：页面弹窗还是置物架恢复出来的 */
  origin: 'page' | 'shelf';
  /** 页面标识：恢复窗口按它继续记字号 / 播放偏好 */
  storageScope: string;
  /** 设置里选定的外部播放器名，随快照存一份 */
  externalApp?: string;
  /** 窗口标题与置物架 tip */
  title: string;
};

export const createVideoShelf = ({
  activeId,
  disabled,
  externalApp,
  items,
  origin,
  storageScope,
  surfaceId,
  title,
}: VideoShelfOptions): FreeModalShelf => ({
  disabled,
  id: videoShelfId(storageScope, activeId),
  kind: 'video-preview',
  origin,
  snapshot: {
    activeId,
    externalApp,
    items: items.map((item) => ({
      id: item.id,
      name: item.name,
      poster: item.poster,
      src: item.src,
    })),
    storageScope,
  },
  surfaceId: origin === 'shelf' ? surfaceId : undefined,
  title,
});
