/**
 * 弹窗登记栈：记录当前打开着的可收架弹窗，供「图标是否激活」与点图标恢复使用。
 * 页面弹窗与置物架窗口都登记；最后一个是最上层。
 */

import { useRef, useState } from 'react';
import type { RefObject } from 'react';

import type { ShelfEntry, ShelfModalRegistration } from '../types';

/** 栈状态与动作 */
export type UseShelfModalStackResult = {
  /** 最上层登记的弹窗 id；没有或条目已不在置物架里时为 null */
  activeEntryId: string | null;
  /** 供 Provider 在恢复窗口前查同一 id 的页面弹窗 */
  modalStack: RefObject<ShelfModalRegistration[]>;
  /** 登记一扇弹窗，返回注销函数 */
  registerModal: (registration: ShelfModalRegistration) => () => void;
};

export const useShelfModalStack = (
  entries: readonly ShelfEntry[],
): UseShelfModalStackResult => {
  const modalStack = useRef<ShelfModalRegistration[]>([]);
  const [openModalIds, setOpenModalIds] = useState<readonly string[]>([]);

  const registerModal = (registration: ShelfModalRegistration) => {
    modalStack.current = [...modalStack.current, registration];

    setOpenModalIds((current) =>
      current.includes(registration.id)
        ? current
        : [...current, registration.id],
    );

    return () => {
      modalStack.current = modalStack.current.filter(
        (candidate) => candidate !== registration,
      );
      setOpenModalIds((current) =>
        current.filter((id) => id !== registration.id),
      );
    };
  };

  /** 取最后打开的、且置物架里有对应条目的页面弹窗 id */
  const activeEntryId =
    openModalIds.reduce<string | null>(
      (found, id) =>
        entries.some((entry) => entry.id === id) ? id : found,
      null,
    );

  return { activeEntryId, modalStack, registerModal };
};
