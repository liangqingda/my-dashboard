/**
 * 知识库复习动作编排：复习一次 / 标记已掌握 / 推迟 7 天。
 *
 * 写操作只动记录仓库；成功后用接口回包的最新索引整体替换列表，不再多请求一次。
 * 失败走全局通知，与英语知识库删除动作同一口径。
 */

import { useCallback, useState } from 'react';

import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';
import {
  reviewTechRecord,
  type TechNotesIndex,
  type TechRecord,
  type TechReviewAction,
} from '@/utils/tech-notes';

/** 动作编排的入参 */
type Params = {
  /** 写成功、提示之后：页面用最新索引替换列表 */
  applyIndex: (index: TechNotesIndex) => void;
};

/** 对外暴露的状态与动作 */
export type UseReviewActResult = {
  /** 本次动作进行中的记录 ID；按钮置灰 */
  busyId: string;
  /** 发起一次复习动作 */
  act: (record: TechRecord, action: TechReviewAction) => void;
};

/** 动作 → 成功提示文案 */
const ACT_SUCCESS: Record<TechReviewAction, string> = {
  reviewed: '已记一次复习',
  mastered: '已标记为掌握',
  learning: '已取消掌握',
  snooze: '已推迟 7 天',
};

export const useReviewAct = ({ applyIndex }: Params): UseReviewActResult => {
  const [busyId, setBusyId] = useState('');

  const act = useCallback(
    async (record: TechRecord, action: TechReviewAction) => {
      setBusyId(record.id);

      try {
        applyIndex(await reviewTechRecord(record.id, action));
        notify({ color: 'teal', message: ACT_SUCCESS[action] });
      } catch (caught) {
        notify({
          color: 'red',
          message: getErrorMessage(caught, '复习动作失败'),
        });
      } finally {
        setBusyId('');
      }
    },
    [applyIndex],
  );

  return { act, busyId };
};
