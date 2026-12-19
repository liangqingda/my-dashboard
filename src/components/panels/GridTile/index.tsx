/**
 * 网格瓦片：文件夹 / 文件 / 应用 / 笔记条目共用的一套外壳（16:10 图源盒 + 名称 + 补充信息）。
 *
 * 只排版式与交互态：图源与文案由调用方给，操作组、玻璃层、进度条都是插槽；
 * 文件页的拖拽 / 落点 / 待拖拽 / 搬家状态、笔记页的状态文字与点击打开都落在同一份样式上，
 * 新页面要「像访达那样一格」直接用这个组件，不再复制瓦片样式。
 */

import { Badge, UnstyledButton } from '@mantine/core';

import TileMetaDivider from '@/components/panels/TileMetaDivider';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { cx } from '@/utils/cx';

import type { GridTileProps } from './types';

import styles from './index.scss';

const GridTile = ({
  actions,
  ariaLabel,
  buttonProps,
  buttonRef,
  containerProps,
  disabled = false,
  footer,
  hint,
  label,
  labelLines = 2,
  media,
  mediaBox = 'fill',
  meta,
  metaTone = 'muted',
  onOpen,
  overlay,
  state,
  tag,
  tipOff = false,
}: GridTileProps) => {
  const { className: containerClassName, ...containerRest } = containerProps ?? {};
  const { dragging, dropActive, dropBlocked, moving, pending } = state ?? {};

  /** 图源：按盒子形态套一层（`none` 就让它自己排，应用图标这类自带尺寸） */
  const mediaSlot =
    mediaBox === 'none' ? (
      <span className={styles.mediaBare}>{media}</span>
    ) : (
      <span
        className={cx(
          styles.media,
          mediaBox === 'square' && styles.mediaSquare,
          mediaBox === 'compact' && styles.mediaCompact,
        )}
      >
        {media}
      </span>
    );

  /** 名称 + 补充信息：两种瓦片的文字区完全同版式，只有文案来源不同 */
  const content = (
    <>
      {mediaSlot}
      <span className={styles.body}>
        <FreeTruncatedText
          className={styles.name}
          disabled={tipOff}
          ellipsis="end"
          lines={labelLines}
          position="top"
          text={label}
        />
        {/*
          * 末行：补充信息与状态徽标（已归档 / 学习中 这类）并排，两者都在时中间隔一条短竖线。
          * 只有一段就不画竖线——单段前面的竖线看起来像缺了半句。
          */}
        {meta === undefined && tag === undefined ? null : (
          <span
            className={cx(
              styles.meta,
              metaTone === 'accent' && styles.metaAccent,
            )}
          >
            {meta}
            {meta !== undefined && tag !== undefined ? (
              <TileMetaDivider />
            ) : null}
            {tag === undefined ? null : (
              <Badge
                className={styles.tag}
                color={tag.color}
                size="xs"
                variant="light"
              >
                {tag.label}
              </Badge>
            )}
          </span>
        )}
      </span>
    </>
  );

  return (
    <div
      className={cx(
        styles.wrapper,
        dragging && styles.dragging,
        dropActive && styles.dropActive,
        dropBlocked && styles.dropBlocked,
        moving && styles.moving,
        pending && styles.pending,
        containerClassName,
      )}
      {...containerRest}
    >
      {overlay}
      {hint === undefined ? null : <span className={styles.hint}>{hint}</span>}

      {onOpen === undefined ? (
        <div className={styles.tile}>{content}</div>
      ) : (
        <UnstyledButton
          aria-label={ariaLabel ?? label}
          className={cx(styles.tile, styles.openable)}
          disabled={disabled}
          onClick={onOpen}
          ref={buttonRef}
          type="button"
          {...buttonProps}
        >
          {content}
        </UnstyledButton>
      )}

      {footer === undefined ? null : <div className={styles.footer}>{footer}</div>}
      {actions === undefined ? null : (
        <div className={styles.actions}>{actions}</div>
      )}
    </div>
  );
};

export default GridTile;
