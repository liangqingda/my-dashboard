import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

/**
 * 分组段的高度过渡：折叠态不持久化动画高度。
 *
 * 纯 `grid-template-rows: 1fr → 0fr` 在 auto 高度容器里收成 0 不可靠，这里按实测高度
 * 跑 `max-height` 过渡：收起先钉住当前高度再下一帧收成 0；展开先压到 0、提交状态后下一帧
 * 撑到内容高。动画结束再把内联高度交还自然高度。
 *
 * **整批开合也走同一趟过渡**：段头点击这条路由本 hook 自己排（并在 `handledRef` 留标记），
 * 折叠集合被外部一次改掉（标题栏「全部展开」/「收齐」、「只留一组」顺手收掉的其它段）时，
 * 没有标记的那几段在布局相位钉住起点高度、下一帧再写目标——状态已经提交过，所以起点必须
 * 在绘制前补上，否则会先闪一帧最终形态。
 *
 * 表格这类「收起即卸载条目行」的视图不接这个 hook：没有高度动画可跑。
 * 键类型由调用方给定（各页的分组键不同），本层只按高度与键管理。
 */

/** 第二次写高度前等一帧布局；用定时器而不是 rAF：隐藏标签页里 rAF 会被挂起 */
const SECOND_FRAME_MS = 20;

type BodyHeightMap<K extends string> = Partial<Record<K, number>>;

export const useGroupBodyAnimation = <K extends string>(
  collapsedGroups: ReadonlySet<K>,
  onToggleGroup: (key: K) => void,
) => {
  const bodyRefs = useRef(new Map<K, HTMLDivElement>());
  const [bodyHeights, setBodyHeights] = useState<BodyHeightMap<K>>({});
  /** 正在收起、等高度动画结束后再提交折叠状态的分组键 */
  const committingRef = useRef(new Set<K>());
  /** 第二次写高度的定时器：重复点击 / 卸载时先取消，避免写过期末高度 */
  const timerRefs = useRef(new Map<K, number>());
  /** 段头点击已经自己排过动画的键：折叠集合随之变化时不要当成整批改的再演一遍 */
  const handledRef = useRef(new Set<K>());
  /** 上一次提交后的折叠集合：拿它认出「这次是哪些段变了」 */
  const previousCollapsedRef = useRef<ReadonlySet<K>>(collapsedGroups);

  const setHeight = useCallback((key: K, height: number | undefined) => {
    setBodyHeights((prev) => {
      const next = { ...prev };

      if (height === undefined) {
        delete next[key];
      } else {
        next[key] = height;
      }

      return next;
    });
  }, []);

  const cancelTimer = useCallback((key: K) => {
    const timer = timerRefs.current.get(key);

    if (timer !== undefined) {
      window.clearTimeout(timer);
      timerRefs.current.delete(key);
    }
  }, []);

  /** 先把起始高度布局出来，再写目标高度，高度才有过渡可跑 */
  const scheduleSecondHeight = useCallback(
    (key: K, apply: () => void) => {
      cancelTimer(key);
      const timer = window.setTimeout(apply, SECOND_FRAME_MS);

      timerRefs.current.set(key, timer);
    },
    [cancelTimer],
  );

  const handleToggle = useCallback(
    (key: K) => {
      const body = bodyRefs.current.get(key);
      const willCollapse = !collapsedGroups.has(key);

      if (!body) {
        onToggleGroup(key);
        return;
      }

      /** 这一段的高度由这里排，稍后折叠集合跟着变时整批那一趟要跳过它 */
      handledRef.current.add(key);

      if (willCollapse) {
        committingRef.current.add(key);
        setHeight(key, body.scrollHeight);
        scheduleSecondHeight(key, () => setHeight(key, 0));
      } else {
        // 展开途中被再次点开：清掉待提交的收起流程，直接走展开
        committingRef.current.delete(key);
        cancelTimer(key);
        setHeight(key, 0);
        onToggleGroup(key);
        scheduleSecondHeight(key, () => {
          const next = bodyRefs.current.get(key);

          if (next) {
            setHeight(key, next.scrollHeight);
          }
        });
      }
    },
    [cancelTimer, collapsedGroups, onToggleGroup, scheduleSecondHeight, setHeight],
  );

  const handleBodyTransitionEnd = useCallback(
    (key: K) => {
      if (committingRef.current.has(key)) {
        committingRef.current.delete(key);
        onToggleGroup(key);
        setHeight(key, undefined);
      } else {
        // 展开动画结束：内联高度交还自然高度
        setHeight(key, undefined);
      }
    },
    [onToggleGroup, setHeight],
  );

  /**
   * 整批开合（标题栏「全部展开」/「收齐」、手风琴顺手收掉的其它段）补一趟同一份高度过渡。
   * 这些段没有 `handledRef` 标记，说明它们的高度没人排过：在布局相位先把起点钉住
   * （收起留当前高度、展开压到 0），下一帧再写目标，绘制前就位、不闪最终形态。
   * 正在收、等着收完再提交的那几段（`committingRef`）要把提交取消：状态已经由这一批改过了，
   * 动画结束时不能再按「点一下」把这一段翻回去。
   */
  useLayoutEffect(() => {
    const previous = previousCollapsedRef.current;

    previousCollapsedRef.current = collapsedGroups;

    if (previous === collapsedGroups) {
      return;
    }

    for (const key of collapsedGroups) {
      if (previous.has(key)) {
        continue;
      }

      /** 段头点击排过的那一段：高度已经在走，不再补一趟 */
      const handled = handledRef.current.delete(key);

      if (handled) {
        continue;
      }

      /** 已经在自己收的：让它走完，只摘掉收尾那次提交 */
      const wasCommitting = committingRef.current.delete(key);
      const body = bodyRefs.current.get(key);

      if (wasCommitting || !body) {
        continue;
      }

      setHeight(key, body.scrollHeight);
      scheduleSecondHeight(key, () => setHeight(key, 0));
    }

    for (const key of previous) {
      if (collapsedGroups.has(key)) {
        continue;
      }

      const handled = handledRef.current.delete(key);

      if (handled) {
        continue;
      }

      committingRef.current.delete(key);

      if (!bodyRefs.current.has(key)) {
        continue;
      }

      setHeight(key, 0);
      scheduleSecondHeight(key, () => {
        const next = bodyRefs.current.get(key);

        if (next) {
          setHeight(key, next.scrollHeight);
        }
      });
    }
  }, [collapsedGroups, scheduleSecondHeight, setHeight]);

  const registerBody = useCallback(
    (key: K) => (el: HTMLDivElement | null) => {
      if (el) {
        bodyRefs.current.set(key, el);
      } else {
        bodyRefs.current.delete(key);
      }
    },
    [],
  );

  const bodyStyle = useCallback(
    (key: K): CSSProperties | undefined => {
      const maxHeight = bodyHeights[key];

      return maxHeight === undefined ? undefined : { maxHeight: `${maxHeight}px` };
    },
    [bodyHeights],
  );

  return {
    registerBody,
    bodyStyle,
    onToggleGroup: handleToggle,
    onBodyTransitionEnd: handleBodyTransitionEnd,
  };
};
