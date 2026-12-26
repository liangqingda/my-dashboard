/**
 * 分组段列表：一颗 `GroupHeader` + 可折叠段体，段体收起 / 展开按实测高度跑过渡，
 * 段与段之间一条分割线。文件页目录网格与笔记页集合网格共用这一份外壳。
 *
 * 只做外壳：段体里排什么（网格列宽、行距、瓦片 / 行）由调用方通过 `content` 给，
 * 收起集合与切换动作也归调用方（`@/hooks/useGroupCollapse`），这里不判断分组依据。
 */

import type { TransitionEvent } from 'react';

import { useGroupBodyAnimation } from '@/hooks/useGroupBodyAnimation';
import { cx } from '@/utils/cx';
import GroupHeader from '@/components/panels/GroupHeader';

import type { GroupSectionsProps } from './types';

import styles from './index.scss';

const GroupSections = <Key extends string>({
  collapsedGroups,
  groups,
  onToggleGroup,
}: GroupSectionsProps<Key>) => {
  /** 段体高度过渡：收起 / 展开按实测高度跑平滑动画 */
  const bodyAnimation = useGroupBodyAnimation(collapsedGroups, onToggleGroup);

  /** 只认高度过渡结束，避免段内其它属性的 transitionend 误触发提交 */
  const handleBodyTransitionEnd =
    (key: Key) => (event: TransitionEvent<HTMLDivElement>) => {
      if (event.propertyName === 'max-height') {
        bodyAnimation.onBodyTransitionEnd(key);
      }
    };

  return (
    <>
      {groups.map(({ content, count, key, label, labelInteractive }) => {
        const collapsed = collapsedGroups.has(key);

        return (
          <section
            className={cx(styles.group, collapsed && styles.groupCollapsed)}
            key={key}
          >
            <GroupHeader
              collapsed={collapsed}
              count={count}
              label={label}
              labelInteractive={labelInteractive}
              onToggle={() => bodyAnimation.onToggleGroup(key)}
            />
            <div
              className={cx(styles.body, collapsed && styles.bodyCollapsed)}
              onTransitionEnd={handleBodyTransitionEnd(key)}
              ref={bodyAnimation.registerBody(key)}
              style={bodyAnimation.bodyStyle(key)}
            >
              <div className={styles.bodyInner}>{content}</div>
            </div>
          </section>
        );
      })}
    </>
  );
};

export default GroupSections;
