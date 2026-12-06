/**
 * 程序坞的三条「异常」提示：整个坞满员、某一类格位占满、状态存不下来；
 * 外加一条「替你收进来了一条」的白话说明（子区块窗返回整篇、而整篇不在坞里时）。
 *
 * 都用固定 id：连续点几次只会替换同一条通知，不叠一摞一样的红条。
 * 这里不发「收起成功」之类的正向提示——收起有飞入动画本身给反馈，多余的通知只是噪音。
 */

import { notify } from '@/utils/notify';

import { MAX_DOCK_ENTRIES } from '../constants';

import type { DockKindFull } from './dock-entries';

const DOCK_FULL_NOTICE_ID = 'dock-full';
const DOCK_KIND_FULL_NOTICE_ID = 'dock-kind-full';
const DOCK_PERSIST_NOTICE_ID = 'dock-persist-failed';
const DOCK_PARENT_COLLECTED_NOTICE_ID = 'dock-parent-collected';

/** 提示里怎么称呼这一类窗（没登记的就叫窗口） */
const DOCK_KIND_NOUN: Partial<Record<DockKindFull['kind'], string>> = {
  'video-preview': '视频',
};

/** 程序坞已满：这一条没有收进去，不动坞里已有的条目 */
export const notifyDockFull = (): void => {
  notify({
    color: 'orange',
    id: DOCK_FULL_NOTICE_ID,
    message: `程序坞已满（最多 ${MAX_DOCK_ENTRIES} 条）`,
  });
};

/** 这一类窗的格位已占满：这一条没有收进去，坞里同类条目不动 */
export const notifyDockKindFull = ({ kind, limit }: DockKindFull): void => {
  const noun = DOCK_KIND_NOUN[kind] ?? '窗口';

  notify({
    color: 'orange',
    id: DOCK_KIND_FULL_NOTICE_ID,
    message: `程序坞里最多留 ${limit} 个${noun}`,
  });
};

/** 条目写不进存储：本次会话仍可用，刷新后回到上次的列表 */
export const notifyDockPersistFailed = (): void => {
  notify({
    color: 'red',
    id: DOCK_PERSIST_NOTICE_ID,
    message: '程序坞状态没能存进本地存储，刷新后会回到上次的列表',
  });
};

/**
 * 子区块窗点「返回整篇预览」、而坞里没有那一篇：为了落到整篇，替他收了一条。
 * 收起本身有动画，但这一条不是他自己按的收坞键，得说清楚条目是哪来的。
 */
export const notifyDockParentCollected = (): void => {
  notify({
    color: 'blue',
    id: DOCK_PARENT_COLLECTED_NOTICE_ID,
    message: '整篇预览原本不在程序坞：已替你收进一条并打开',
  });
};
