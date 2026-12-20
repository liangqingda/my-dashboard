/**
 * 当前打开的笔记：按名取正文、翻篇、保存后重取、header 刷新、删除。
 *
 * 列表只带摘要，所以「这一篇的正文」是一份独立状态：打开 / 翻篇 / 保存 / 刷新
 * 都走这一套流程，并共用同一个请求序号，连点时只认最后一次（早到的响应直接丢掉）。
 */

import {
  startTransition,
  useCallback,
  useRef,
  useState,
} from 'react';

import { useDockOptional } from '@/dock/hooks/useDock';
import {
  useActiveRecordInitial,
  useActiveRecordSync,
} from '@/hooks/useActiveRecordUrl';
import { useRestoreActiveRecord } from '@/hooks/useRestoreActiveRecord';
import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';

import type {
  NoteDeleteMode,
  NoteSummary,
  UseActiveNoteResult,
} from '../types';import {
  deleteEnglishNoteWithNotice,
  setNoteMasteryWithNotice,
  saveEnglishNoteWithCommitNotice,
} from '../utils/note-actions';
import {
  dropNoteCache,
  readNoteCache,
  writeNoteCache,
} from '../utils/note-cache';
import { getNoteUrlKey } from '../utils/notes';
import { fetchEnglishNote } from '../utils/notes-api';

/** 取数失败时的兜底文案 */
const READ_ERROR_FALLBACK = '读取笔记正文失败';

/*
 * 加载态从打开那一刻就亮，压到正文到位为止：正文没到之前正文区必须是骨架，
 * 不能空着——空一屏再填正文，看起来就是「点了没反应、然后突然蹦出来」。
 * 只在「已经知道会长成什么块结构」的正文上用骨架（静态条），不闪转圈。
 */

/** 入参 */
type UseActiveNoteOptions = {
  /** 列表里的全部摘要：打开时按名找它，拿到标题与分类归属 */
  notes: NoteSummary[];
  /** 摘要可能变了（保存后分类 / 知识点 / 时间会变），交回列表去替换那一条 */
  onSummary: (summary: NoteSummary) => void;
  /** 一篇被删掉了，交回列表把它摘掉 */
  onDeleted: (name: string) => void;
  /**
   * 一篇被归档了：文件挪进了归档目录，路径与分组归属都变了，
   * 交回列表重取一次（页面那边只是重新读盘，不另存第二份摘要）。
   */
  onMastered: () => void;
  /** 列表是否已就绪（取数结束）：只在传 `urlParam` 时有意义 */
  ready?: boolean;
  /** 把打开笔记的相对路径同步到该 query 参数；不传则不写地址栏，也不做刷新恢复 */
  urlParam?: string;
};

/** 两条摘要是否完全一致：一致就不用回灌列表，省一次整份看板的重算与重渲染 */
const isSameSummary = (current: NoteSummary, next: NoteSummary): boolean =>
  current.categoryKey === next.categoryKey &&
  current.mastered === next.mastered &&
  current.nextReviewAt === next.nextReviewAt &&
  current.topic === next.topic &&
  current.updatedAt === next.updatedAt;

/**
 * 打开一篇、取正文。
 * 先开弹窗再取：列表里没有正文可顶，等正文回来才开弹窗会有一段什么都没有的空档。
 * 取不到就明确报错并关掉弹窗，不让空弹窗冒充一篇内容。
 */
export const useActiveNote = ({
  notes,
  onSummary,
  onDeleted,
  onMastered,
  ready = true,
  urlParam,
}: UseActiveNoteOptions): UseActiveNoteResult => {
  const [active, setActive] = useState<NoteSummary | null>(null);
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  /** 归档的二次确认层是否打开 */
  const [masterConfirming, setMasterConfirming] = useState(false);
  /** 是否正在挪文件：确认按钮 loading，期间整扇窗关不掉 */
  const [mastering, setMastering] = useState(false);
  /** 打开请求的序号：连点两篇时只认最后一次 */
  const openSeq = useRef(0);
  /** 刷新恢复：URL 上的初始定位键，列表取到匹配项后自动开一次 */
  const urlInitialKey = useActiveRecordInitial(urlParam);

  useActiveRecordSync(active === null ? null : getNoteUrlKey(active), urlParam);
  /** 程序坞里指向这篇笔记的条目（含它的子区块）随删除一起摘掉 */
  const dock = useDockOptional();

  /** 取当前这一篇的最新正文；摘要一起回来的话顺手回灌列表 */
  const readActive = useCallback(
    async (name: string) => {
      const body = await fetchEnglishNote(name);

      if (!body) {
        return false;
      }

      writeNoteCache(body);
      setContent(body.content);

      if (body.summary) {
        setActive(body.summary);
        onSummary(body.summary);
      }

      return true;
    },
    [onSummary],
  );

  const open = useCallback(
    async (name: string) => {
      /*
       * 摘要只用来补标题与分类归属，没有它也能按名取正文：程序坞恢复窗一挂载就要开窗，
       * 等摘要列表回来再取正文会多一个完整的往返（慢网络下就是「点了半天不出内容」）。
       * 正文响应自带摘要，回来再补上。
       */
      const summary = notes.find((note) => note.name === name) ?? null;

      openSeq.current += 1;

      const cached = readNoteCache(name);

      /*
       * 命中缓存：正文与摘要直接上屏、不铺骨架，这一篇就算打开完了，**不再补后台请求**——
       * 反复打开、切页回来重开、从程序坞再开一扇都不重复读盘。
       * 想拿仓库里的最新改动，用弹窗 header 的刷新按钮（或缓存 10 分钟过期后自动重取）。
       */
      if (cached !== undefined) {
        setActive(cached.summary ?? summary);
        setContent(cached.content);
        setLoading(false);

        return;
      }

      const seq = openSeq.current;

      setActive(summary);
      setContent(null);
      setLoading(true);

      try {
        const body = await fetchEnglishNote(name);

        if (seq !== openSeq.current) {
          return;
        }

        if (!body) {
          throw new Error('这篇笔记读不到了（可能刚被删掉）');
        }

        writeNoteCache(body);

        /*
         * 正文转成弹窗内容是一次不小的同步渲染（最长的那篇 30 KB），
         * 放进 transition 让它不跟弹窗出现抢同一帧；加载态一并在同一批结束，
         * 避免出现「骨架没了但正文还没画出来」的空档。
         */
        startTransition(() => {
          setContent(body.content);
          setLoading(false);

          /* 摘要没在列表里（程序坞直接按名恢复）时，正文响应里的这份就是唯一来源 */
          if (body.summary) {
            setActive(body.summary);
          }
        });

        /*
         * 列表里没有这一篇（程序坞按名恢复、快照名与列表短暂不同步）时这份摘要就是新的，
         * 一律回灌；列表里已有且一致就不必再让整份看板重算。
         */
        if (
          body.summary &&
          (summary === null || !isSameSummary(summary, body.summary))
        ) {
          onSummary(body.summary);
        }
      } catch (caught) {
        if (seq !== openSeq.current) {
          return;
        }

        setActive(null);
        setContent(null);
        setLoading(false);
        notify({
          color: 'red',
          message: getErrorMessage(caught, READ_ERROR_FALLBACK),
        });
      }
    },
    [notes, onSummary],
  );

  /** 刷新恢复：列表就绪后按 URL 打开上次那一篇；恢复没落定前列表按首屏加载态对待 */
  const openRestored = useCallback(
    (note: NoteSummary) => {
      void open(note.name);
    },
    [open],
  );

  const restoring = useRestoreActiveRecord({
    initialKey: urlInitialKey,
    itemKey: getNoteUrlKey,
    items: notes,
    open: openRestored,
    ready,
  });

  const close = useCallback(() => {
    // 序号自增让还在路上的响应作废，别在关窗之后又把正文 / 摘要写回来
    openSeq.current += 1;
    setActive(null);
    setContent(null);
    setLoading(false);
    setMasterConfirming(false);
  }, []);

  /**
   * 保存弹窗里的编辑：写回源文件、提交记录仓库，再只取这一篇的最新正文与摘要。
   * 重取失败不影响保存结果，下次打开会重新取。
   */
  const save = useCallback(
    async (markdown: string, original: string) => {
      if (!active) {
        return {};
      }

      const result = await saveEnglishNoteWithCommitNotice(
        active.name,
        markdown,
        original,
      );

      try {
        await readActive(active.name);
      } catch {
        // 保存已经成功，重取失败只是这一轮没刷新到最新正文
      }

      return result;
    },
    [active, readActive],
  );

  /** 弹窗 header 的刷新：只重取当前这一篇，原地更新正文与摘要 */
  const refresh = useCallback(async () => {
    if (!active) {
      return;
    }

    await readActive(active.name);
  }, [active, readActive]);

  /**
   * 删除当前这一篇：默认两边都删；`mode` 为 `markdown` 只删 md、记录留在库里，
   * 为 `record` 只删记录、md 留作练习材料。删完自动提交（并推送），成功后关弹窗，
   * 删掉 md 时再把它从列表里摘掉（只删记录时这一篇还在，列表得留着），
   * 并用一条提示交代删了什么 / 留了什么、提交 / 推送到了哪一步；
   * 失败原样抛出（确认层收起、正文留着，不让弹窗先关掉再说「其实没删」）。
   */
  const remove = useCallback(
    async (mode: NoteDeleteMode = 'both') => {
      if (!active) {
        return;
      }

      const { name } = active;
      const deleted = await deleteEnglishNoteWithNotice(name, mode);

      // 缓存的正文不再可信：删掉 md 时这一篇已不存在，只删记录时正文也要按文件重读
      dropNoteCache(name);

      /*
       * 笔记连同它在程序坞里的子区块一起摘掉：正文已经取不回来，图标留着只会点开一片占位。
       * 只删记录时 md 还在，坞条目继续有效，不动。
       */
      if (deleted.noteDeleted) {
        dock?.removeDeletedContent({ kind: 'note', noteTitle: name });
      }

      close();

      // 只删记录时笔记文件原样还在：列表里这一篇不能跟着消失
      if (deleted.noteDeleted) {
        onDeleted(name);
      }
    },
    [active, close, dock, onDeleted],
  );

  /**
   * 归档 / 取消归档：勾选框只负责开确认层，真正的挪文件在 `confirm` 里。
   * 方向按这一篇现在的状态反过来：没归档就归档，已归档就挪回分类目录。
   */
  const requestMastery = useCallback(() => {
    if (!active) {
      return;
    }

    setMasterConfirming(true);
  }, [active]);

  const cancelMastery = useCallback(() => setMasterConfirming(false), []);

  /**
   * 确认变更：插件把 md 在两个目录之间挪一次并自动提交，成功后关窗、摘掉坞条目并让列表重取。
   * 失败时提示并**留着确认层**——文件还在原处，用户可以重试或取消，不用再点一遍勾选框。
   *
   * @returns 成功 true、失败 false；后备坞窗据此决定挪完是否跟着关窗。
   */
  const confirmMastery = useCallback(async (): Promise<boolean> => {
    if (!active || mastering) {
      return false;
    }

    const { mastered: current, name } = active;
    const next = !current;
    const label = next ? '归档' : '取消归档';

    setMastering(true);

    try {
      await setNoteMasteryWithNotice(name, next);

      /* 旧路径的正文缓存与坞条目都指向挪走的文件：一起清掉，重新打开时按新路径各来一份 */
      dropNoteCache(name);
      dock?.removeDeletedContent({ kind: 'note', noteTitle: name });
      close();
      onMastered();

      return true;
    } catch (error: unknown) {
      notify({
        color: 'red',
        message: getErrorMessage(error, `${label}这篇笔记失败`),
        title: `${label}失败`,
      });

      return false;
    } finally {
      setMastering(false);
    }
  }, [active, close, dock, mastering, onMastered]);

  return {
    active,
    close,
    content,
    loading,
    mastery: {
      cancel: cancelMastery,
      confirm: confirmMastery,
      confirming: masterConfirming,
      mastered: active?.mastered === true,
      mastering,
      request: requestMastery,
    },
    open,
    refresh,
    remove,
    restoring,
    save,
  };
};
