/**
 * 相册网格：按分组段摆瓦片，段标题可折叠。
 *
 * 只有一种形态（固定网格），没有表格模式；列宽基准由设置项的「瓦片宽度」透传，
 * 列数交给 `repeat(auto-fill, minmax(...))` 按容器宽度自己折。
 */

import type { CSSProperties } from 'react';
import { memo } from 'react';
import { Collapse } from '@mantine/core';

import GroupHeader from '@/components/panels/GroupHeader';

import type { AlbumGroup, AlbumItem } from '../types';
import AlbumTile from '../AlbumTile';

import type { AlbumGridProps } from './types';

import styles from './index.scss';

/** 分组段标题的计数分隔符 */
const COUNT_SEPARATOR = ' · ';

const AlbumGrid = memo(
  ({
    collapsed,
    groupMode,
    groups,
    onOpen,
    onToggleGroup,
    tileWidth,
    veilOpacity,
  }: AlbumGridProps) => (
    <div
      className={styles.root}
      style={{ '--album-tile-width': `${tileWidth}px` } as CSSProperties}
    >
      {groups.map((group: AlbumGroup) => {
        const isCollapsed = groupMode !== 'none' && collapsed.has(group.key);

        return (
          <section className={styles.group} key={group.key}>
            {groupMode === 'none' ? null : (
              <GroupHeader
                collapsed={isCollapsed}
                label={`${group.label}${COUNT_SEPARATOR}${group.items.length}`}
                onToggle={() => onToggleGroup(group.key)}
              />
            )}

            <Collapse expanded={!isCollapsed} transitionDuration={160}>
              <div className={styles.grid}>
                {group.items.map((item: AlbumItem) => (
                  <AlbumTile
                    item={item}
                    key={item.path}
                    onOpen={onOpen}
                    veilOpacity={veilOpacity}
                  />
                ))}
              </div>
            </Collapse>
          </section>
        );
      })}
    </div>
  ),
);

export default AlbumGrid;
