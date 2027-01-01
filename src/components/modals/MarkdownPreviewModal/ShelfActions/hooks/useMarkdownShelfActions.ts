/** 置物架里的 Markdown 窗：按当前条目 id 读取页面登记的能力。 */

import { useSyncExternalStore } from 'react';

import {
  readMarkdownShelfActions,
  subscribeMarkdownShelfActions,
} from '../Registry';

export const useMarkdownShelfActions = (id: string) =>
  useSyncExternalStore(
    subscribeMarkdownShelfActions,
    () => readMarkdownShelfActions(id),
    () => null,
  );
