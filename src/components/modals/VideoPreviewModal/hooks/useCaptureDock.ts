/**
 * 截图落盘后的程序坞入口：设置开着时，把刚写下的这一张收进程序坞。
 *
 * 弹窗只知道自己截了一张图（`receipt` 里带落盘路径），收不收由用户偏好决定；
 * 收进的方式是同一条 `image-preview` 快照（坞条目只存路径，名称与取图地址在坞窗里推导）。
 *
 * 「显示截图」开着时走 `flyCaptureToDock`：玻璃卡片先按设置里的档位亮相，再飞进新条目摆出的虚位；
 * 关掉时只在坞里添这条条目、不摆卡片也不飞（不传起飞点，坞条也不为它展开）——
 * 截图这一下就只是写盘，画面上什么也不弹。
 *
 * 卡片大小按「当前播放器内容区」算，而不是整个视口：全屏时画面多大，卡片就跟着多大，
 * 默认 45% 是内容区的 45%。
 *
 * 没有程序坞（单测 / 独立渲染）或落盘接口没给路径时不收，只保留原来「已保存」的提示。
 */

import { useCallback } from 'react';
import type { RefObject } from 'react';

import { useDockOptional } from '@/dock/hooks/useDock';
import { flyCaptureToDock } from '@/dock/utils/dock-capture';
import { imageDockDraft } from '@/dock/utils/dock-content';

import { baseNameOfPath } from '@/pages/Files/utils/files';

import type { VideoPreviewCaptureReceipt } from '../types';

/** 入参 */
type Params = {
  /** 设置里「截图后加入程序坞」是否开着 */
  enabled: boolean;
  /** 设置里「截图后显示这一张」是否开着：关掉时不摆卡片、不飞入 */
  preview: boolean;
  /** 卡片初始大小（占播放器内容区的百分比，45–85） */
  cardScale: number;
  /** 当前播放器内容区：卡片的尺寸与中心都按它算；全屏时跟着变大 */
  stageRef: RefObject<HTMLElement | null>;
  /** 页面标识：拼这一条 `image-preview` 条目的 id 与快照命名空间 */
  storageScope: string;
};

/**
 * 返回「截图成功后要不要收进程序坞」的回调；不适合收时什么都不做。
 *
 * @param params 偏好开关、卡片档位、播放器内容区与页面标识
 */
export const useCaptureDock = ({
  cardScale,
  enabled,
  preview,
  stageRef,
  storageScope,
}: Params) => {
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

      /* 关掉「显示截图」：只把条目添进坞，不摆卡片、不飞，也不为它展开坞条 */
      if (!preview) {
        dock.collect(draft);

        return;
      }

      /*
       * 全屏（整屏 / 网页全屏 / 原生全屏）里坞条默认收起：不为了这一个图标把它顶到画面上，
       * 飞入也没有虚位可落。卡片在原地淡出，条目照收；
       * 用户自己按 `J` 把坞条叫出来时照旧飞（那时图标本来就看得见）。
       */
      const insideFullscreen =
        dock.fullscreenCount > 0 ||
        dock.nativeFullscreen ||
        dock.windowFullscreen;
      const flight = !insideFullscreen || dock.dockOpen;

      void flyCaptureToDock({
        anchorRect: stageRef.current?.getBoundingClientRect() ?? null,
        cardScale: cardScale / 100,
        collect: (sourceEl) => dock.collect(draft, sourceEl),
        dataUrl,
        entryId: draft.id,
        flight,
      });
    },
    [cardScale, dock, enabled, preview, stageRef, storageScope],
  );
};
