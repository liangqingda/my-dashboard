/**
 * 截图落盘后的程序坞入口：设置开着时，把刚写下的这一张收进程序坞。
 *
 * 弹窗只知道自己截了一张图（`receipt` 里带落盘路径），收不收由用户偏好决定；
 * 收进的方式是同一条 `image-preview` 快照（坞条目只存路径，名称与取图地址在坞窗里推导），
 * 动画由 `flyCaptureToDock` 统一做：玻璃卡片先亮相，再飞进新条目摆出的虚位。
 *
 * 没有程序坞（单测 / 独立渲染）或落盘接口没给路径时不收，只保留原来「已保存」的提示。
 */

import { useCallback } from 'react';

import { useDockOptional } from '@/dock/hooks/useDock';
import { flyCaptureToDock } from '@/dock/utils/dock-capture';
import { imageDockDraft } from '@/dock/utils/dock-content';

import { baseNameOfPath } from '@/pages/Files/utils/files';

import type { VideoPreviewCaptureReceipt } from '../types';

/** 入参 */
type Params = {
  /** 设置里「截图后加入程序坞」是否开着 */
  enabled: boolean;
  /** 页面标识：拼这一条 `image-preview` 条目的 id 与快照命名空间 */
  storageScope: string;
};

/**
 * 返回「截图成功后要不要收进程序坞」的回调；不适合收时什么都不做。
 *
 * @param params 偏好开关与页面标识
 */
export const useCaptureDock = ({ enabled, storageScope }: Params) => {
  const dock = useDockOptional();

  return useCallback(
    (dataUrl: string, receipt: VideoPreviewCaptureReceipt) => {
      const path = receipt.path ?? '';

      if (!enabled || dock === null || path.length === 0) {
        return;
      }

      const draft = imageDockDraft({
        activeId: path,
        items: [{ id: path }],
        storageScope,
        title: receipt.name ?? baseNameOfPath(path),
      });

      void flyCaptureToDock({
        collect: (sourceEl) => dock.collect(draft, sourceEl),
        dataUrl,
        entryId: draft.id,
      });
    },
    [dock, enabled, storageScope],
  );
};
