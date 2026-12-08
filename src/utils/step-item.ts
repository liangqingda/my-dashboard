/**
 * 上一篇 / 下一篇是谁：越过列表两端时折回另一端，最后一篇的下一个是第一篇。
 *
 * 翻篇是围着这一份列表看，不是从头读到尾，所以两端不设墙；折回那一步仍按按下的方向播
 * （方向由触发动作给，见 `useSlideDirection`），不按序号先后猜。
 * 没有可去的地方——列表为空、只有一条、当前位置不在列表里——给 `undefined`，调用方原地不动。
 */
export const stepItem = <Item>(
  items: readonly Item[],
  index: number,
  delta: number,
): Item | undefined => {
  const total = items.length;

  if (index < 0 || index >= total || total < 2) {
    return undefined;
  }

  return items[(((index + delta) % total) + total) % total];
};
