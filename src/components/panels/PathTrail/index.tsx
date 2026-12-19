/**
 * 路径条：根在左、当前层在最右，中间每一段可点回那一层。
 * 文件页的目录面包屑与笔记页的「全部 → 分类 → …」共用这一份字号、间距与交互，
 * 根用什么图标、有没有占位文案由调用方给。
 */

import { UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';

import type { PathTrailProps } from './types';

import styles from './index.scss';

const PathTrail = ({ ariaLabel, items, placeholder }: PathTrailProps) => {
  /** 没有路径时的一句话；调用方不传就整条不出现 */
  const renderEmpty = () =>
    placeholder === undefined ? null : (
      <span className={styles.placeholder}>{placeholder}</span>
    );

  return (
    <nav aria-label={ariaLabel} className={styles.breadcrumb}>
      {items.length === 0
        ? renderEmpty()
        : items.map((item, index) => {
            const isLast = index === items.length - 1;

            return (
              <span className={styles.segment} key={item.key}>
                {index === 0 ? null : (
                  <IconChevronRight
                    aria-hidden="true"
                    className={styles.separator}
                    size={13}
                  />
                )}
                {isLast ? (
                  <span className={styles.current}>
                    {item.icon}
                    {item.label}
                  </span>
                ) : (
                  <UnstyledButton
                    className={styles.link}
                    onClick={item.onClick}
                    type="button"
                  >
                    {item.icon}
                    {item.label}
                  </UnstyledButton>
                )}
              </span>
            );
          })}
    </nav>
  );
};

export default PathTrail;
