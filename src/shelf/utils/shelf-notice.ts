/**
 * 置物架「收不进去」时的两条提示：某一类格位占满、状态存不下来。
 *
 * 整架不设条数上限，所以没有「架满了」这一档：条数多少只决定架条上摆几颗（后加入的
 * `SHELF_BAR_VISIBLE_ENTRIES` 颗），不影响收不收得进来。
 * 都用固定 id：连续点几次只会替换同一条通知，不叠一摞一样的红条。
 * 这里不发「收起成功」之类的正向提示——收起有飞入动画本身给反馈，多余的通知只是噪音。
 */

import { notify } from '@/utils/notify';

import type { ShelfKindFull } from './shelf-entries';

const SHELF_KIND_FULL_NOTICE_ID = 'shelf-kind-full';
const SHELF_PERSIST_NOTICE_ID = 'shelf-persist-failed';

/** 提示里怎么称呼这一类窗（没登记的就叫窗口） */
const SHELF_KIND_NOUN: Partial<Record<ShelfKindFull['kind'], string>> = {
  'video-preview': '视频',
};

/** 这一类窗的格位已占满：这一条没有收进去，架里同类条目不动 */
export const notifyShelfKindFull = ({ kind, limit }: ShelfKindFull): void => {
  const noun = SHELF_KIND_NOUN[kind] ?? '窗口';

  notify({
    color: 'orange',
    id: SHELF_KIND_FULL_NOTICE_ID,
    message: `置物架里最多留 ${limit} 个${noun}`,
  });
};

/** 条目写不进存储：本次会话仍可用，刷新后回到上次的列表 */
export const notifyShelfPersistFailed = (): void => {
  notify({
    color: 'red',
    id: SHELF_PERSIST_NOTICE_ID,
    message: '置物架状态没能存进本地存储，刷新后会回到上次的列表',
  });
};
