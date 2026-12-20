/**
 * 地址栏恢复打开：进入页面时把 URL 上那条记录重新打开一次。
 *
 * 为什么要 `restoring`：列表一回来就铺出内容，随后弹窗才打开，中间会看到列表闪一下
 * 再被弹窗盖住。恢复没落定前把列表按「首屏还没读到」对待（骨架 / 遮罩由各列表组件自己铺），
 * 落定那一帧弹窗与列表同时到，观感就是「骨架 → 弹窗」。
 *
 * 落定的两种结局：找到那条并打开；列表读完了也没有这一条（链接指向的记录已不在），
 * 放弃恢复、照常显示列表。列表还没读完时不下结论，继续等。
 */

import { useEffect, useState } from 'react';

type Options<T> = {
  /** 地址栏上的初始键；null 表示这次进入不需要恢复 */
  initialKey: string | null;
  /** 当前列表 */
  items: readonly T[];
  /** 从一条记录上取定位键：与地址栏上那个键同一套拼法 */
  itemKey: (item: T) => string;
  /** 在列表里找到那条之后打开它 */
  open: (target: T) => void;
  /**
   * 列表是否已就绪（取数结束，成功或失败都算）。
   * 未就绪时列表还在铺骨架，不能据此判定「这条记录已经不在」。
   */
  ready: boolean;
};

/** 返回「恢复还没落定」：页面把它并进列表的加载态 */
export const useRestoreActiveRecord = <T>({
  initialKey,
  items,
  itemKey,
  open,
  ready,
}: Options<T>): boolean => {
  /** 恢复是一次性的：落定之后列表再怎么变都不再自动开窗 */
  const [settled, setSettled] = useState(initialKey === null);

  useEffect(() => {
    if (settled || initialKey === null) {
      return;
    }

    const target = items.find((item) => itemKey(item) === initialKey);

    /* 列表还在读：等它读完再判「有没有这一条」，别提前放弃恢复 */
    if (target === undefined && !ready) {
      return;
    }

    // URL 恢复收尾是浏览器外部输入到应用状态的一次性同步：落定即解除首屏加载态
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 同上
    setSettled(true);

    if (target !== undefined) {
      open(target);
    }
  }, [initialKey, itemKey, items, open, ready, settled]);

  return !settled;
};
