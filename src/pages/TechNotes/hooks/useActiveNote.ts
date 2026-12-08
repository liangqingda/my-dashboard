/**
 * 当前打开的技术笔记：按笔记路径取正文、翻篇。
 *
 * 列表只带摘要，所以「这一篇的正文」是一份独立状态：打开 / 翻篇
 * 都走这一套流程，并共用同一个请求序号，连点时只认最后一次（早到的响应直接丢掉）。
 */

import { startTransition, useCallback, useRef, useState } from 'react';

import { getErrorMessage } from '@/utils/error';
import {
  fetchTechNote,
  type TechRecord,
} from '@/utils/tech-notes';

import { readNoteCache, writeNoteCache } from '../utils/note-cache';

/** 取数失败时的兜底文案 */
const READ_ERROR_FALLBACK = '读取笔记正文失败';

/** 入参 */
type UseActiveNoteOptions = {
  /** 列表里的全部摘要：打开时按路径找它，拿到标题与分类归属 */
  notes: TechRecord[];
};

/** 对外暴露的状态与动作 */
export type UseActiveNoteResult = {
  /** 当前打开的摘要；null 表示关着 */
  active: TechRecord | null;
  /** 正文内容；还没取到时为 null */
  content: string | null;
  /** 正文是否还在取 */
  loading: boolean;
  /** 打开一篇 */
  open: (record: TechRecord) => void;
  /** 关掉预览 */
  close: () => void;
  /** 重取当前这一篇的正文；开着弹窗时才有效 */
  refresh: () => Promise<void>;
  /** 翻到列表里的上一篇 / 下一篇 */
  step: (delta: 1 | -1) => void;
};

/**
 * 打开一篇、取正文。先开弹窗再取：列表里没有正文可顶，
 * 等正文回来再开弹窗会有一段什么都没有的空档。取不到就明确报错并关掉弹窗。
 */
export const useActiveNote = ({ notes }: UseActiveNoteOptions): UseActiveNoteResult => {
  const [active, setActive] = useState<TechRecord | null>(null);
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const openSeq = useRef(0);

  /** 按路径取当前这一篇的正文 */
  const readActive = useCallback(async (record: TechRecord) => {
    const body = await fetchTechNote(record.note);

    writeNoteCache(record, body);
    setContent(body);
    setActive(record);

    return true;
  }, []);

  const open = useCallback(
    (record: TechRecord) => {
      openSeq.current += 1;

      const seq = openSeq.current;
      const cached = readNoteCache(record.note);

      /*
       * 命中缓存：正文与摘要直接上屏，不再铺骨架。
       * 后台仍照常重取一次——仓库随时在改，缓存只负责「不等骨架」，不负责「永远最新」；
       * 重取失败不打断阅读，已显示的就是这一篇的正文。
       */
      if (cached !== undefined) {
        setActive(cached.summary);
        setContent(cached.content);
        setLoading(false);

        void fetchTechNote(record.note)
          .then((body) => {
            if (seq !== openSeq.current) {
              return;
            }

            writeNoteCache(record, body);

            startTransition(() => {
              setContent(body);
              setActive(record);
            });
          })
          .catch(() => {
            // 后台重取失败：缓存正文照常可读，不让「又没读到」把刚打开的窗关掉。
          });

        return;
      }

      setActive(record);
      setContent(null);
      setLoading(true);

      readActive(record)
        .then(() => {
          if (seq !== openSeq.current) {
            return;
          }

          setLoading(false);
        })
        .catch((caught: unknown) => {
          if (seq !== openSeq.current) {
            return;
          }

          setContent(
            `> 读取失败：${getErrorMessage(caught, READ_ERROR_FALLBACK)}`,
          );
          setLoading(false);
        });
    },
    [readActive],
  );

  const close = useCallback(() => {
    openSeq.current += 1;
    setActive(null);
    setContent(null);
    setLoading(false);
  }, []);

  /**
   * 弹窗 header 的刷新：只重取当前这一篇，原地更新正文与缓存。
   * 不铺骨架（刷新按钮自带 loading）；失败原样抛出，由弹窗切成「刷新失败」提示；
   * 途中换篇 / 关窗则这次结果作废。
   */
  const refresh = useCallback(async () => {
    if (active === null) {
      return;
    }

    const seq = openSeq.current;
    const body = await fetchTechNote(active.note);

    if (seq !== openSeq.current) {
      return;
    }

    writeNoteCache(active, body);
    setContent(body);
  }, [active]);

  /** 翻篇：位置按列表顺序算，越界直接忽略 */
  const step = useCallback(
    (delta: 1 | -1) => {
      if (active === null) {
        return;
      }

      const index = notes.findIndex((item) => item.id === active.id);

      if (index < 0) {
        return;
      }

      const target = notes[index + delta] as TechRecord | undefined;

      if (target !== undefined) {
        open(target);
      }
    },
    [active, notes, open],
  );

  /**
   * 开着的那条若已被筛掉，立刻关掉：列表重算（换筛选 / 搜索）属于外部同步输入，
   * 直接关窗避免弹窗挂在一条看不见的记录上。
   */
  if (active !== null && !notes.some((item) => item.id === active.id)) {
    setActive(null);
    setContent(null);
    setLoading(false);
  }

  return { active, content, loading, open, close, refresh, step };
};
