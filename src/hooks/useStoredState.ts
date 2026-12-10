import { useCallback, useState } from 'react';

import { readStoredString, writeStoredString } from '@/utils/local-storage';
import type { StoredCodec } from '@/utils/local-storage';

/**
 * 与 localStorage 同步的界面状态：初值读存储（经 codec 还原），每次变更写回，
 * 刷新页面重新进入后保持上次的展开 / 收起、全屏、视图形态。
 *
 * `key` 在组件生命周期内必须保持不变（换页面、换服务都是重新挂载），
 * 所以只在首次挂载读一次存储；之后以 state 为准，避免每次渲染都碰同步 I/O。
 *
 * `update` 返回是否真的写进了存储：多数偏好不看这个结果，程序坞用它区分「刷新后会丢」。
 *
 * `setLocal` 只改本轮界面、不写存储：进全屏临时收起这类「退出就还原」的会话态用它，
 * 落进存储的话刷新就把临时态当成了偏好。
 *
 * 不用 `@mantine/hooks` 的 `useLocalStorage`：它每次 set 都写存储并派发 window 事件，默认开着
 * `sync`（别的标签页改同一个 key 会回读覆盖当前值），`key` 变化时还会重读一遍，存储不可用时
 * 再打 `console.warn`。这里只要「挂载读一次、之后只写」，明确不要跨标签页旧值
 * （见 `@/utils/local-storage` 的说明），失败也静默，见 `docs/dependencies.md`。
 */
export const useStoredState = <T>(key: string, codec: StoredCodec<T>) => {
  const [value, setValue] = useState<T>(() => codec.decode(readStoredString(key)));

  const update = useCallback(
    (next: T): boolean => {
      setValue(next);

      return writeStoredString(key, codec.encode(next));
    },
    [codec, key],
  );

  /** 只改本轮界面状态、不写存储：临时收起 / 恢复这类会话态专用 */
  const setLocal = useCallback((next: T) => {
    setValue(next);
  }, []);

  return [value, update, setLocal] as const;
};
