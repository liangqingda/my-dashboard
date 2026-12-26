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
 * 一段的内容：给了 `onClick` 就可点，否则只展示；末段加粗成「当前层」的字色。
 *
 * 末段在导航形态里天然不可点（它就是当前层，再点一次回原地没有意义）；
 * 标题形态里没有「当前层」可言——程序坞页的段头每一段都是能去的地方，末段照样可点。
 */
const renderSegmentContent = (
  item: PathTrailItem,
  asLabel: boolean,
  isLast: boolean,
) => {
  const clickable = item.onClick !== undefined && (asLabel || !isLast);
  const tone = isLast ? styles.current : styles.plain;
  const content = (
    <>
      {item.icon}
      {item.label}
    </>
  );

  if (!clickable) {
    return <span className={tone}>{content}</span>;
  }

  return (
    <UnstyledButton
      className={cx(tone, styles.clickable)}
      onClick={item.onClick}
      type="button"
    >
      {content}
    </UnstyledButton>
  );
};

const PathTrail = ({
  ariaLabel,
  items,
  placeholder,
  variant = 'nav',
}: PathTrailProps) => {
  /** 标题形态：不套 `nav`（外层那枚折叠按钮才是整行的点击目标），分段要不要可点由每段的 `onClick` 定 */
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
