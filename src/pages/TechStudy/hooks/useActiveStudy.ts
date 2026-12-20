import { useCallback, useEffect, useRef, useState } from 'react';

import {
  useActiveRecordInitial,
  useActiveRecordSync,
} from '@/hooks/useActiveRecordUrl';
import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';
import { fetchStudyNote, type StudyRecord } from '@/utils/study-notes';

import { readStudyCache, writeStudyCache } from '../utils/note-cache';

/** 当前打开的那一篇、正文与翻篇动作 */
export type UseActiveStudyResult = {
  /** 当前打开的记录；没开就是 null */
  active: StudyRecord | null;
  /** 当前这篇的正文（已去掉一级标题）；还在取时为 null */
  body: string | null;
  loading: boolean;
  open: (record: StudyRecord) => void;
  close: () => void;
  /** 重新取当前这一篇的正文：只重读一次盘，不写库 */
  refresh: () => Promise<void>;
  previous: (() => void) | null;
  next: (() => void) | null;
  position: { index: number; total: number } | undefined;
};

/**
 * 预览的打开、取正文与翻篇。
 *
 * 正文按「打开一次取一次」：命中缓存就不发请求（反复打开、切页回来重开都直接上屏），
 * 没命中才取；想拿仓库里的最新改动用弹窗 header 的刷新按钮，缓存 10 分钟过期后自动重取。
 * 请求序号保证快速翻篇时先回来的旧响应不会盖住当前这篇。
 */
export const useActiveStudy = (
  notes: StudyRecord[],
  urlParam?: string,
): UseActiveStudyResult => {
  const [active, setActive] = useState<StudyRecord | null>(null);
  const [body, setBody] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);
  /** 刷新恢复：URL 上的初始路径，列表取到匹配项后自动开一次 */
  const urlInitialPath = useActiveRecordInitial(urlParam);

  useActiveRecordSync(active?.path ?? null, urlParam);
  /** 恢复开窗只做一次：列表陆续补齐后不重复触发 */
  const restoredRef = useRef(false);

  const load = useCallback(async (record: StudyRecord) => {
    const current = requestId.current + 1;

    requestId.current = current;
    setLoading(true);
    setBody(null);

    try {
      const markdown = await fetchStudyNote(record.path);

      if (requestId.current !== current) {
        return;
      }

      writeStudyCache(record.path, markdown);
      setBody(markdown);
    } catch (caught) {
      if (requestId.current !== current) {
        return;
      }

      notify({
        color: 'red',
        message: getErrorMessage(caught, '读取这篇学习笔记失败'),
      });
    } finally {
      if (requestId.current === current) {
        setLoading(false);
      }
    }
  }, []);

  const open = useCallback(
    (record: StudyRecord) => {
      /* 打开就作废在途的旧请求：命中缓存时不发请求，这一句是它唯一的作废点 */
      requestId.current += 1;
      setActive(record);

      const cached = readStudyCache(record.path);

      if (cached !== undefined) {
        setBody(cached);
        setLoading(false);

        return;
      }

      void load(record);
    },
    [load],
  );

  /** 刷新恢复：列表取到初始路径对应的笔记后自动开一次；匹配不到就留在关窗态 */
  useEffect(() => {
    if (restoredRef.current || urlInitialPath === null) {
      return;
    }

    const target = notes.find((item) => item.path === urlInitialPath);

    if (target === undefined) {
      return;
    }

    restoredRef.current = true;
    // 地址栏恢复属于外部输入同步：挂载后按 URL 打开上次那一篇，只做一次
    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL 恢复开窗是浏览器外部输入到应用状态的一次性同步
    open(target);
  }, [urlInitialPath, notes, open]);

  const close = useCallback(() => {
    requestId.current += 1;
    setActive(null);
    setBody(null);
    setLoading(false);
  }, []);

  const refresh = useCallback(async () => {
    if (active !== null) {
      await load(active);
    }
  }, [active, load]);

  /** 翻篇按页面当前铺出来的顺序走（筛选与排序之后的那一份） */
  const index =
    active === null ? -1 : notes.findIndex((note) => note.path === active.path);

  const neighbor = (offset: number) => {
    const target = index + offset;

    if (index === -1 || target < 0 || target >= notes.length) {
      return null;
    }

    return () => open(notes[target]);
  };

  return {
    active,
    body,
    close,
    loading,
    next: neighbor(1),
    open,
    position:
      index === -1 ? undefined : { index: index + 1, total: notes.length },
    previous: neighbor(-1),
    refresh,
  };
};
