/**
 * 状态徽标：文案与色系由调用方给出（服务行按 running / build 推导，
 * 运行时条目按宿主与入口层的状态推导），组件只负责外观。
 */

import { cx } from '@/utils/cx';

import type { ServiceStatusPillProps } from './types';

import styles from './index.scss';

const ServiceStatusPill = ({
  view,
  className,
  compact = false,
}: ServiceStatusPillProps) => {
  const { label, tone } = view;

  return (
    <span
      className={cx(
        styles.pill,
        compact && styles.compact,
        styles[tone],
        className,
      )}
      data-tone={tone}
    >
      <span aria-hidden="true" className={styles.dot} />
      {label}
    </span>
  );
};

export default ServiceStatusPill;
