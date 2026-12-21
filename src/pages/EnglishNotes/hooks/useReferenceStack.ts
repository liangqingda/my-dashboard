/**
 * 英语笔记页的正文双链引用层栈：取正文 / 回灌摘要与主预览同一套口径，
 * 骨架压在公共 `useNoteReferenceStack` 上，这里只注入本页的缓存与取数适配。
 */

import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';
import { useNoteReferenceStack } from '@/hooks/useNoteReferenceStack';

import type { NoteBody, NoteSummary } from '../types';
import { readNoteCache, writeNoteCache } from '../utils/note-cache';
import { fetchEnglishNote } from '../utils/notes-api';

/** 入参 */
type UseReferenceStackOptions = {
  /** 正文回来后把最新摘要回灌列表 */
  onSummary: (summary: NoteSummary) => void;
};

/**
 * 维护主预览之上的引用层栈：一层层叠上去，关栈顶回到上一层。
 *
 * @returns 栈内各层、栈顶层与压栈 / 弹栈 / 清栈 / 重取栈顶动作
 */
export const useReferenceStack = ({ onSummary }: UseReferenceStackOptions) => {
  const stack = useNoteReferenceStack<NoteSummary, NoteBody>({
    identify: (note) => note.name,
    readCache: (note) => readNoteCache(note.name),
    writeCache: (_note, body) => writeNoteCache(body),
    fetchBody: async (note) => {
      const body = await fetchEnglishNote(note.name);

      if (body === null) {
        throw new Error('这篇笔记读不到了（可能刚被删掉）');
      }

      return body;
    },
    toContent: (body) => body.content,
    onBody: (_note, body) => {
      if (body.summary !== null) {
        onSummary(body.summary);
      }
    },
    onError: (_note, error) => {
      notify({
        color: 'red',
        message: getErrorMessage(error, '读取笔记正文失败'),
      });
      /* 读取失败不收留在栈上：关掉这一层，回到上一篇 */
      stack.closeTop();
    },
  });

  return stack;
};
