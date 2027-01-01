/**
 * 置物架内换窗的方向：按条目在置物架里的先后算，往后点就向左滑，往前点就向右滑。
 */

import type { ShelfSlideDirection } from './shelf-motion';

type OrderedEntry = {
  id: string;
};

export const slideDirectionOf = (
  entries: readonly OrderedEntry[],
  fromId: string,
  toId: string,
): ShelfSlideDirection => {
  const from = entries.findIndex((entry) => entry.id === fromId);
  const to = entries.findIndex((entry) => entry.id === toId);

  return to >= 0 && from >= 0 && to < from ? 'prev' : 'next';
};
