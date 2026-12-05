import { Group, Text } from '@mantine/core';
import { IconExternalLink } from '@tabler/icons-react';

import type { RowTag } from '../types';

import type { ServiceRowFrameProps } from './types';

import styles from './index.scss';

/** 按探测结果取 tag 样式：无探测用中性描边，通过用绿色，未通过用警示虚线 */
const resolveTagClass = (tag: RowTag): string => {
  if (tag.ok === undefined) {
    return styles.tag;
  }

  return tag.ok ? styles.tagOk : styles.tagMissing;
};

/** 一组 tag：端口与检查项共用，顺序与调用方给的一致 */
const renderTags = (tags: RowTag[]) =>
  tags.map((tag) => (
    <span className={resolveTagClass(tag)} key={tag.label}>
      {tag.label}
    </span>
  ));

/**
 * 服务行外壳：标题（可带外链）、右侧操作、说明与附注区。
 *
 * 标题右侧的 tag 分三组：状态徽标（调用方通过 badges 传）、端口、检查项，
 * 组与组之间用竖线隔开；服务列表里两类条目的行布局与外观只在这里写一份。
 */
const ServiceRowFrame = ({
  label,
  title,
  href,
  badges,
  actions,
  description,
  ports = [],
  checks = [],
  children,
}: ServiceRowFrameProps) => (
  <article aria-label={label} className={styles.row}>
    <div className={styles.topRow}>
      <div className={styles.nameRow}>
        {href ? (
          <a
            aria-label={`访问 ${title}`}
            className={styles.nameLink}
            href={href}
            rel="noreferrer"
            target="_blank"
          >
            {title}
            <IconExternalLink aria-hidden="true" size={14} />
          </a>
        ) : (
          <Text className={styles.name} fw={600}>
            {title}
          </Text>
        )}
        {badges}
        {ports.length > 0 && (
          <span aria-hidden="true" className={styles.separator} />
        )}
        {renderTags(ports)}
        {checks.length > 0 && (
          <span aria-hidden="true" className={styles.separator} />
        )}
        {renderTags(checks)}
      </div>
      {actions ? (
        <Group className={styles.actions} gap="xs">
          {actions}
        </Group>
      ) : null}
    </div>
    <div className={styles.desc}>
      <Text c="dimmed" component="span" size="sm">
        {description}
      </Text>
    </div>
    {children}
  </article>
);

export default ServiceRowFrame;
