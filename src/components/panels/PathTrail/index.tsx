/**
 * 路径条：根在左、当前层在最右，中间每一段可点回那一层。
 * 文件页的目录面包屑与笔记页的「全部 → 分类 → …」共用这一份字号、间距与交互，
 * 根用什么图标、有没有占位文案由调用方给。
 *
 * 另有一档只展示的形态（`variant="label"`）：分组段头把「技术 > 笔记 > 文件夹链」当标题用，
 * 不套 `nav`、分段不可点——外层已经是一枚折叠按钮，里面不能再嵌一条导航。
 */

import { UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';

import { cx } from '@/utils/cx';

import type { PathTrailItem, PathTrailProps } from './types';

import styles from './index.scss';

/**
 * 一段的内容：末段永远只展示；标题形态的非末段也是纯文字；导航形态的非末段才可点。
 * 抽成函数是为了避开三元嵌套——三档判断挤在一处读不出哪档配哪个动作。
 */
const renderSegmentContent = (
  item: PathTrailItem,
  asLabel: boolean,
  isLast: boolean,
) => {
  if (isLast) {
    return (
      <span className={styles.current}>
        {item.icon}
        {item.label}
      </span>
    );
  }

  if (asLabel) {
    return (
      <span className={styles.plain}>
        {item.icon}
        {item.label}
      </span>
    );
  }

  return (
    <UnstyledButton className={styles.link} onClick={item.onClick} type="button">
      {item.icon}
      {item.label}
    </UnstyledButton>
  );
};

const PathTrail = ({
  ariaLabel,
  items,
  placeholder,
  variant = 'nav',
}: PathTrailProps) => {
  /** 标题形态：只展示，不套 `nav`、分段不可点（外层那枚折叠按钮承担点击） */
  const asLabel = variant === 'label';

  /** 没有路径时的一句话；调用方不传就整条不出现 */
  const renderEmpty = () =>
    placeholder === undefined ? null : (
      <span className={styles.placeholder}>{placeholder}</span>
    );

  const trail =
    items.length === 0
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
              {renderSegmentContent(item, asLabel, isLast)}
            </span>
          );
        });

  return asLabel ? (
    <span className={cx(styles.breadcrumb, styles.label)}>{trail}</span>
  ) : (
    <nav aria-label={ariaLabel} className={styles.breadcrumb}>
      {trail}
    </nav>
  );
};

export default PathTrail;
