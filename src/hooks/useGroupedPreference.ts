/**
 * 「分组展示」偏好：只记一个开关，默认开启——显式关过才记住关。
 *
 * 存储键由页面给（技术方案 / 技术笔记 / 英语笔记 / 知识库各记一份），
 * 怎么分组、段按什么顺序排归各页的 `utils`；这里不掺业务判定。
 * 四个笔记页共用这一份，别再各写一个 `useXxxGrouped`。
 */

import { useStoredState } from '@/hooks/useStoredState';
import { ON_FLAG_CODEC } from '@/utils/local-storage';

/** 分组偏好 hook 暴露的状态与动作 */
export type UseGroupedPreferenceResult = {
  /** 是否分组展示 */
  grouped: boolean;
  /** 开合分组展示（写回 localStorage） */
  setGrouped: (grouped: boolean) => void;
};

export const useGroupedPreference = (
  storageKey: string,
): UseGroupedPreferenceResult => {
  const [grouped, setGrouped] = useStoredState<boolean>(
    storageKey,
    ON_FLAG_CODEC,
  );

  return { grouped, setGrouped };
};
