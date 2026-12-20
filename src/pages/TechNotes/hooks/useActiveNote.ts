/**
 * 当前打开的技术笔记：按笔记路径取正文、翻篇。
 *
 * 列表只带摘要，所以「这一篇的正文」是一份独立状态：打开 / 翻篇
 * 都走这一套流程，并共用同一个请求序号，连点时只认最后一次（早到的响应直接丢掉）。
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { useMounted } from '@/hooks/useMounted';
import {
  useActiveRecordInitial,
  useActiveRecordSync,
} from '@/hooks/useActiveRecordUrl';
import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';
import { stepItem } from '@/utils/step-item';
import {
  fetchTechNote,
  setTechNoteMastery,
  type TechMasteryResult,
  type TechRecord,
} from '@/utils/tech-notes';

import { readNoteCache, writeNoteCache } from '../utils/note-cache';

/** 取数失败时的兜底文案 */
const READ_ERROR_FALLBACK = '读取笔记正文失败';

/** 归档失败时的兜底文案 */
const MASTERY_ERROR_FALLBACK = '改归档状态失败';

/** 归档 / 取消归档的提示：先报这次改没改，再补一句提交结果 */
const notifyMastery = (result: TechMasteryResult): void => {
  const head = ((): string => {
    if (result.changed) {
      return result.mastered ? '记录已标为已掌握' : '记录已恢复为未掌握';
    }

    return result.mastered ? '这条记录原本就是已掌握' : '这条记录原本就未掌握';
  })();

  const commitLine = ((): string => {
    if (result.commitError !== undefined) {
      return `自动提交失败：${result.commitError}`;
    }

    if (result.commitSkipped !== undefined) {
      return result.commitSkipped;
    }

    return result.commitHash === undefined ? '' : `已提交 ${result.commitHash}`;
  })();

  notify({
    color: result.commitError === undefined ? 'teal' : 'orange',
    message: commitLine === '' ? head : `${head}；${commitLine}`,
    title: result.mastered ? '已归档' : '已取消归档',
  });
};

/** 入参 */
type UseActiveNoteOptions = {
  /** 列表里的全部摘要：打开时按路径找它，拿到标题与分类归属 */
  notes: TechRecord[];
  /** 归档状态变过之后调：页面重拉索引，列表与缓存跟着对齐 */
  onMastered?: () => void;
  /** 把打开记录的 id 同步到该 query 参数；不传则不写地址栏，也不做刷新恢复 */
  urlParam?: string;
};

/** 归档相关的状态与动作：勾选框、二次确认层都读这一份 */
export type UseNoteMasteryResult = {
  /** 二次确认层是否打开 */
  confirming: boolean;
  /** 正在提交：确认按钮 loading */
  mastering: boolean;
  /** 点勾选框：只开确认层 */
  request: () => void;
  /** 关掉确认层 */
  cancel: () => void;
  /** 确认：按当前状态取反，成功返回 true */
  confirm: () => Promise<boolean>;
};

/** 对外暴露的状态与动作 */
export type UseActiveNoteResult = {
  /** 当前打开的摘要；null 表示关着 */
  active: TechRecord | null;
  /** 正文内容；还没取到时为 null */
  content: string | null;
  /** 正文是否还在取 */
  loading: boolean;
  /** 归档状态 */
  mastery: UseNoteMasteryResult;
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
export const useActiveNote = ({
  notes,
  onMastered,
  urlParam,
}: UseActiveNoteOptions): UseActiveNoteResult => {
  const [active, setActive] = useState<TechRecord | null>(null);
  /** 刷新恢复：URL 上的初始记录，列表取到匹配项后自动开一次 */
  const urlInitialId = useActiveRecordInitial(urlParam);

  useActiveRecordSync(active?.id ?? null, urlParam);
  /** 恢复开窗只做一次：列表陆续补齐后不重复触发 */
  const restoredRef = useRef(false);
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [masterConfirming, setMasterConfirming] = useState(false);
  const [mastering, setMastering] = useState(false);
  const openSeq = useRef(0);
  /** 一次性写操作的挂载守卫：归档请求回来时页面 / 坞窗可能已经卸载 */
  const mounted = useMounted();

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

      // 换篇先收起上一篇留下的确认层：那层问的是「要不要归档这一篇」，不能跟着滚到下一篇
      setMasterConfirming(false);

      const cached = readNoteCache(record.note);

      /*
       * 命中缓存：正文与摘要直接上屏、不铺骨架，这一篇就算打开完了，**不再补一次后台请求**——
       * 同一页里反复打开、翻过去再翻回来都不重复读盘。
       * 缓存在写入后 10 分钟内有效，过期按「没缓存」重取；想立刻拿仓库里的最新改动，
       * 用弹窗 header 的刷新按钮，或切页回来（离开页面会整份清空）。
       */
      if (cached !== undefined) {
        setActive(cached.summary);
        setContent(cached.content);
        setLoading(false);

        return;
      }

      const seq = openSeq.current;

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

  /** 刷新恢复：列表取到初始记录后自动开一次；匹配不到就留在关窗态 */
  useEffect(() => {
    if (restoredRef.current || urlInitialId === null) {
      return;
    }

    const target = notes.find((item) => item.id === urlInitialId);

    if (target === undefined) {
      return;
    }

    restoredRef.current = true;
    // 地址栏恢复属于外部输入同步：挂载后按 URL 打开上次那一篇，只做一次
    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL 恢复开窗是浏览器外部输入到应用状态的一次性同步
    open(target);
  }, [urlInitialId, notes, open]);

  const close = useCallback(() => {
    openSeq.current += 1;
    setActive(null);
    setContent(null);
    setLoading(false);
    setMasterConfirming(false);
  }, []);

  /** 点勾选框：只开确认层，真正的写入留到 confirm */
  const requestMastery = useCallback(() => {
    if (active !== null && !mastering) {
      setMasterConfirming(true);
    }
  }, [active, mastering]);

  const cancelMastery = useCallback(() => {
    if (!mastering) {
      setMasterConfirming(false);
    }
  }, [mastering]);

  /**
   * 确认归档 / 取消归档：按当前状态取反，成功后原地更新这一篇与正文缓存。
   * 不关弹窗——技术笔记归档不挪文件，勾选框原地变一下最清楚；失败保持确认层，
   * 让用户能直接重试。
   */
  const confirmMastery = useCallback(async (): Promise<boolean> => {
    if (active === null || mastering) {
      return false;
    }

    const next = !active.mastered;

    setMastering(true);

    try {
      const result = await setTechNoteMastery(active.id, next);

      // 已经卸载（切页 / 关坞窗）：写入已经发生，但不再往一个消失的界面里写状态
      if (!mounted.current) {
        return true;
      }

      const updated: TechRecord = { ...active, mastered: result.mastered };

      // 期间可能已经翻到下一篇：只更新还在眼前的那一篇，别把旧记录按回去
      setActive((current) => (current?.id === updated.id ? updated : current));

      if (content !== null) {
        writeNoteCache(updated, content);
      }

      setMasterConfirming(false);
      notifyMastery(result);
      onMastered?.();

      return true;
    } catch (caught) {
      if (mounted.current) {
        notify({
          color: 'red',
          message: getErrorMessage(caught, MASTERY_ERROR_FALLBACK),
          title: next ? '归档失败' : '取消归档失败',
        });
      }

      return false;
    } finally {
      if (mounted.current) {
        setMastering(false);
      }
    }
  }, [active, content, mastering, mounted, onMastered]);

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

  /** 翻篇：按列表顺序循环，最后一篇继续往下就是第一篇 */
  const step = useCallback(
    (delta: 1 | -1) => {
      if (active === null) {
        return;
      }

      const index = notes.findIndex((item) => item.id === active.id);
      const target = stepItem(notes, index, delta);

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

  return {
    active,
    content,
    loading,
    mastery: {
      cancel: cancelMastery,
      confirm: confirmMastery,
      confirming: masterConfirming,
      mastering,
      request: requestMastery,
    },
    open,
    close,
    refresh,
    step,
  };
};
