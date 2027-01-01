/**
 * 正文阅读位置的本地记忆：整篇预览与区块预览共用一套。
 *
 * 同一篇（或同一块）再次打开回到上次读到的地方，没记过才回顶部；
 * 位置要跨收起、跨页面、跨关窗重开、刷新页面记住，所以键由调用方给「哪一篇 / 哪一块」，
 * 存在 localStorage（一天没更新即失效，见 `utils/scroll-progress`）。
 *
 * **写入只在离开时发生一次**：滚动过程只把位置留在内存里，关窗 / 收架 / 换篇 / 换页时才落盘，
 * 不跟着滚动事件逐帧写 localStorage。
 *
 * 整页卸载（刷新 / 关标签页 / 切到后台被回收）不跑 React 的 effect 清理，所以另挂
 * `pagehide` 与 `visibilitychange`：那一趟的位置在页面消失前补写一次，否则刷新一次就白读。
 */

import { useEffect, useRef } from 'react';

import { useSettings } from '@/settings/hooks/useSettings';

import { readScrollProgress, writeScrollProgress } from '../utils/scroll-progress';

type UseDocumentScrollMemoryOptions = {
  /** 正文滚动容器（正文节点本身）；加载 / 编辑态为 `null`，此时不读也不写 */
  container: HTMLElement | null;
  /** 这一篇的身份：换篇就换键，各篇的位置互不影响 */
  memoryKey: string;
  /** 弹窗是否打开：关着不做任何读写 */
  opened: boolean;
  /**
   * 是否记录 / 恢复：草稿预览看的是草稿，位置不能写进这一篇的记忆；
   * 由正文工作区按「是否处于编辑态」给。
   */
  enabled: boolean;
  /** 这一窗是不是点置物架图标打开的架窗：作用范围限置物架时，页面弹窗不读也不记 */
  shelfWindow: boolean;
};

/**
 * 正文挂载 / 换篇 / 重开时跳到这一篇上次的位置；离开时把位置写回 localStorage 一次。
 *
 * @param params 容器、内容身份、弹窗开合、是否启用与是否置物架窗（见类型注释）
 */
export const useDocumentScrollMemory = ({
  container,
  shelfWindow,
  enabled,
  memoryKey,
  opened,
}: UseDocumentScrollMemoryOptions): void => {
  /**
   * 全站设置里的「续读」与作用范围：关掉只影响还原，位置照常记着（下次开回续读仍接得上）；
   * 作用范围限置物架时，只有置物架恢复窗按设置还原 / 落盘，页面弹窗每次从头、也不记位置。
   */
  const { resumeReading, resumeScope } = useSettings().settings;
  const resumeEnabled = resumeReading && (resumeScope === 'all' || shelfWindow);

  /**
   * 最近一次由这里写下的位置：它自己触发的 `scroll` 不能算「用户读到的位置」——
   * 内容还没排完时 `scrollTop` 会被高度夹住，反写就会把真正的续读点覆盖成一个更小的值。
   * 用户一旦滚到别的位置，这个守卫就撤掉。
   */
  const restoredTopRef = useRef<number | null>(null);

  useEffect(() => {
    if (!opened || !enabled || !resumeEnabled || container === null) {
      return;
    }

    const scroller = container;
    const target = readScrollProgress(memoryKey) ?? 0;

    scroller.scrollTo({ top: target });

    /**
     * 这一步实际落到了哪儿：图片 / 字体排版可能晚一帧才把高度撑开，
     * 下一帧再补一次；用户已经滚走（值变了）就不抢回来。
     */
    const applied = scroller.scrollTop;

    restoredTopRef.current = applied;

    const frame = requestAnimationFrame(() => {
      if (scroller.scrollTop === applied) {
        scroller.scrollTo({ top: target });
        restoredTopRef.current = scroller.scrollTop;
      }
    });

    return () => {
      cancelAnimationFrame(frame);
      restoredTopRef.current = null;
    };
  }, [container, enabled, memoryKey, opened, resumeEnabled]);

  useEffect(() => {
    if (!opened || !enabled || !resumeEnabled || container === null) {
      return;
    }

    const scroller = container;
    /** 用户读到的位置：只在内存里跟着滚动更新，离开时写一次存储 */
    let latestTop = scroller.scrollTop;
    /** 用户真的滚过没有：只还原没滚过就不写，免得把「内容还没排完被夹住」的高度盖掉旧位置 */
    let dirty = false;

    const handleScroll = () => {
      const top = scroller.scrollTop;

      if (restoredTopRef.current === top) {
        return;
      }

      restoredTopRef.current = null;
      latestTop = top;
      dirty = true;
    };

    /** 把内存里的位置写一次；已经写过的不重复写（`dirty` 归零，再滚会重新置起） */
    const flush = () => {
      if (!dirty) {
        return;
      }

      writeScrollProgress(memoryKey, latestTop);
      dirty = false;
    };

    /**
     * 整页卸载前补写：刷新 / 关标签页走 `pagehide`，被切到后台（移动端 / 内存回收）走
     * `visibilitychange` 的 hidden 档——这两下之后过程随时可能被掐掉，等不到下面的清理。
     */
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flush();
      }
    };

    scroller.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      scroller.removeEventListener('scroll', handleScroll);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', handleVisibilityChange);

      // 关窗 / 收架 / 换篇 / 换页：到这里才写一次存储
      flush();
    };
  }, [container, enabled, memoryKey, opened, resumeEnabled]);
};
