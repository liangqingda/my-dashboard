/**
 * 路径条：根在左、当前层在最右，中间每一段可点回那一层。
 * 文件页的目录面包屑与笔记页的「全部 → 分类 → …」共用这一份字号、间距与交互，
 * 根用什么图标、有没有占位文案由调用方给。
 *
 * 另一档是标题形态（`variant="label"`）：分组段头把「技术 > 笔记 > 文件夹链」当标题用，
 * 不套 `nav`；段上给了 `onClick` 就逐段可点（末段也算），没给就纯展示。可点的段指到就报
 * 「跳转至：段名」——前缀压一档、段名满色加粗，与坞条条目的 tip 同一份两截配色（全局 `.app-tip-*`）。
 */

import type { MouseEvent } from 'react';
import { Tooltip, UnstyledButton } from '@mantine/core';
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

  /**
   * 点一段就是「去那一页 / 那一层」：停在冒泡这一处，别让外层整行的折叠再执行一遍
   * （标题形态的段头里，整行点哪儿都折叠，只有路径例外）。
   */
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    item.onClick?.();
  };

  const button = (
    <UnstyledButton
      className={cx(tone, styles.clickable)}
      onClick={handleClick}
      type="button"
    >
      {content}
    </UnstyledButton>
  );

  /**
   * 标题形态里可点的段就是「去那一页 / 那一层」，但段名本身只是一段路径文字，
   * 不指出来看不出能点：指到就报去哪。导航形态不挂——那一条是常用回退路径，
   * 每段都弹 tip 只是噪音。
   */
  return asLabel ? (
    <Tooltip
      label={
        <>
          <span className="app-tip-action">跳转至：</span>
          <span className="app-tip-name">{item.label}</span>
        </>
      }
      position="top"
      transitionProps={{ duration: 80 }}
      withArrow
      withinPortal
    >
      {button}
    </Tooltip>
  ) : (
    button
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

  /**
   * 标题形态整条路径自成一个点击域：外层是「点哪儿都折叠」的段头行，路径上的分隔符、
   * 段间空隙、没有去处的段都属于路径本身，点它们不该顺手把组折了。
   * 有去处的段在段内已经各自停过冒泡（见 `renderSegmentContent`），这里兜住剩下的空白。
   */
  const handleLabelClick = (event: MouseEvent<HTMLSpanElement>) => {
    event.stopPropagation();
  };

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
    <span
      className={cx(styles.breadcrumb, styles.label)}
      onClick={handleLabelClick}
    >
      {trail}
    </span>
  ) : (
    <nav aria-label={ariaLabel} className={styles.breadcrumb}>
      {trail}
    </nav>
  );
};

export default PathTrail;
