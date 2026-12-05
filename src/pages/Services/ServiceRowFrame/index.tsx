import { Group, Text } from '@mantine/core';
import { IconExternalLink } from '@tabler/icons-react';

import type { ServiceRowFrameProps } from './types';

import styles from './index.scss';

/**
 * 服务行外壳：标题（可带外链）、右侧操作、说明与端口、附注区。
 *
 * 服务列表里两类条目（已登记服务、运行时条目）的行布局与外观只在这里写一份；
 * 操作按钮、日志面板、检查项徽标都由调用方通过插槽传入。
 */
const ServiceRowFrame = ({
  label,
  title,
  href,
  badges,
  actions,
  description,
  ports = [],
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
        {ports.map((port) => (
          <span
            className={port.ok === false ? styles.portMissing : styles.port}
            key={port.label}
          >
            {port.label}
          </span>
        ))}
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
