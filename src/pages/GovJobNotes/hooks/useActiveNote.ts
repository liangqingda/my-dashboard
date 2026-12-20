/**
 * 当前打开的公考条目：按路径取正文、翻篇、刷新。
 *
 * 列表只带摘要，正文是独立状态；打开 / 翻篇共用同一个请求序号，
 * 连点时只认最后一次（早到的响应直接丢掉）。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  useActiveRecordInitial,
  useActiveRecordSync,
} from '@/hooks/useActiveRecordUrl';
import { getErrorMessage } from '@/utils/error';
import { stepItem } from '@/utils/step-item';

import type { GovJobItem, UseActiveNoteResult } from '../types';
import { readNoteCache, writeNoteCache } from '../utils/note-cache';
import { fetchGovJobNote } from '../utils/notes-api';

/** 取数失败时的兜底文案 */
const READ_ERROR_FALLBACK = '读取笔记正文失败';

/** 这一篇已经不在了：不用空正文冒充，直接把原因写进正文位 */
const MISSING_BODY = '> 这篇笔记已经不在了，可能刚被移动或删除。';

export const useActiveNote = (
  items: GovJobItem[],
  urlParam?: string,
): UseActiveNoteResult => {
  const [active, setActive] = useState<GovJobItem | null>(null);
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const openSeq = useRef(0);
  /** 刷新恢复：URL 上的初始条目名，列表取到匹配项后自动开一次 */
  const urlInitialName = useActiveRecordInitial(urlParam);

  useActiveRecordSync(active?.name ?? null, urlParam);
  /** 恢复开窗只做一次：列表陆续补齐后不重复触发 */
  const restoredRef = useRef(false);

  // 卸载后到达的正文响应不再落状态
  useEffect(
    () => () => {
      openSeq.current += 1;
    },
    [],
  );

  const open = useCallback(
    (name: string) => {
      const item = items.find((candidate) => candidate.name === name);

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
    [items],
  );

  /** 刷新恢复：列表取到初始条目后自动开一次；匹配不到就留在关窗态 */
  useEffect(() => {
    if (restoredRef.current || urlInitialName === null) {
      return;
    }

    if (!items.some((item) => item.name === urlInitialName)) {
      return;
    }

    restoredRef.current = true;
    // 地址栏恢复属于外部输入同步：挂载后按 URL 打开上次那一篇，只做一次
    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL 恢复开窗是浏览器外部输入到应用状态的一次性同步
    open(urlInitialName);
  }, [urlInitialName, items, open]);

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

  /** 翻篇：按当前可见顺序循环，最后一篇继续往下就是第一篇 */
  const step = useCallback(
    (delta: 1 | -1) => {
      if (active === null) {
        return;
      }

      const index = items.findIndex((item) => item.name === active.name);
      const target = stepItem(items, index, delta);

      if (target !== undefined) {
        open(target.name);
      }
    },
    [active, items, open],
  );

  /** 开着的那条若已被筛掉，立刻关掉：弹窗不该挂在一条看不见的记录上 */
  if (active !== null && !items.some((item) => item.name === active.name)) {
    setActive(null);
    setContent(null);
    setLoading(false);
  }

  return { active, close, content, loading, open, refresh, step };
};
