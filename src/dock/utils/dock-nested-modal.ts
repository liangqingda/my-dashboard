/**
 * 宿主窗上的二层弹窗：点宿主窗的图标时先收掉它，而不是把整扇窗收进程序坞。
 *
 * 二层弹窗（如整篇预览里点开的子区块预览）在描述符里带上 `nestedIn`（宿主窗的登记 id），
 * 于是点图标那一下能认出「用户眼前这一层是开在这扇窗里的」。只认弹窗栈的栈顶：
 * 底下还压着别的弹窗时，这一层并不是眼前那一层，点图标不该隔空把它关掉。
 */

import type { DockModalRegistration } from '../types';

export const dockNestedModalOf = (
  stack: readonly DockModalRegistration[],
  hostId: string,
): DockModalRegistration | undefined => {
  const topIndex = stack.length - 1;

  if (topIndex < 0) {
    return undefined;
  }

  const top = stack[topIndex];

  return top.nestedIn === hostId ? top : undefined;
};
