/**
 * 当前打开的公考条目：按路径取正文、翻篇、刷新。
 *
 * 列表只带摘要，正文是独立状态；打开 / 翻篇共用同一个请求序号，
 * 连点时只认最后一次（早到的响应直接丢掉）。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';
import { stepItem } from '@/utils/step-item';

import type { GovJobItem, UseActiveNoteResult } from '../types';
import { readNoteCache, writeNoteCache } from '../utils/note-cache';
import { fetchGovJobNote } from '../utils/notes-api';

/** 取数失败时的兜底文案 */
const READ_ERROR_FALLBACK = '读取笔记正文失败';

/** 这一篇已经不在了：不用空正文冒充，直接把原因写进正文位 */
export const MISSING_BODY = '> 这篇笔记已经不在了，可能刚被移动或删除。';

/** 入参 */
type UseActiveNoteOptions = {
  /** 翻篇 / 命中的同源条目范围：与文件列表、计数同一份；调用方在算好范围后传入 */
  items: GovJobItem[];
  /** 全量条目：按名兜底找回摘要，当前篇不在 `items` 内（双链 / 筛选收窄）也能开出窗；不传就只用 `items` */
  fallback?: GovJobItem[];
};

export const useActiveNote = ({
  items,
  fallback,
}: UseActiveNoteOptions): UseActiveNoteResult => {
  const [active, setActive] = useState<GovJobItem | null>(null);
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const openSeq = useRef(0);

  // 卸载后到达的正文响应不再落状态
  useEffect(
    () => () => {
      openSeq.current += 1;
    },
    [],
  );

  const open = useCallback(
    (name: string) => {
      const item =
        items.find((candidate) => candidate.name === name) ??
        (fallback ?? []).find((candidate) => candidate.name === name);

      if (item === undefined) {
        return;
      }

      openSeq.current += 1;

      /* 命中缓存：正文直接上屏、不铺骨架，**不再补请求**——反复打开、切页回来重开都不重复读盘 */
      const cached = readNoteCache(name);

      if (cached !== undefined) {
        setActive(item);
        setContent(cached);
        setLoading(false);

        return;
      }

      const seq = openSeq.current;

      setActive(item);
      setContent(null);
      setLoading(true);

      fetchGovJobNote(name)
        .then((body) => {
          if (seq !== openSeq.current) {
            return;
          }

          if (body !== null) {
            writeNoteCache(name, body);
          }

          setContent(body ?? MISSING_BODY);
          setLoading(false);
        })
        .catch((caught: unknown) => {
          if (seq !== openSeq.current) {
            return;
          }

          setContent(`> 读取失败：${getErrorMessage(caught, READ_ERROR_FALLBACK)}`);
          setLoading(false);
        });
    },
    [items, fallback],
  );
  const close = useCallback(() => {
    openSeq.current += 1;
    setActive(null);
    setContent(null);
    setLoading(false);
  }, []);

  /** 刷新只重取当前这一篇：不铺骨架（刷新按钮自带 loading），失败原样抛给弹窗 */
  const refresh = useCallback(async () => {
    if (active === null) {
      return;
    }

    const seq = openSeq.current;
    const body = await fetchGovJobNote(active.name);

    if (seq !== openSeq.current) {
      return;
    }

    if (body !== null) {
      writeNoteCache(active.name, body);
    }

    setContent(body ?? MISSING_BODY);
  }, [active]);

  /** 翻篇：按给定同源列表顺序循环，最后一篇继续往下就是第一篇 */
  const makeStep = useCallback(
    (scope: GovJobItem[]) => (delta: 1 | -1) => {
      if (active === null) {
        return;
      }

      const index = scope.findIndex((item) => item.name === active.name);
      const target = stepItem(scope, index, delta);

      if (target !== undefined) {
        open(target.name);
      }
    },
    [active, open],
  );

  const step = useCallback(
    (delta: 1 | -1) => {
      makeStep(items)(delta);
    },
    [items, makeStep],
  );

  /** 当前篇不在 `items`（被筛掉 / 移出当前分组）时不主动关窗：双链与兜底开的篇仍能保留正文，只不再参与本组翻篇 */
  return { active, close, content, loading, open, refresh, step, makeStep };
};
