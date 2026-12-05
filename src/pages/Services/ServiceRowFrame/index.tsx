import type { ReactNode } from 'react';
import { Text } from '@mantine/core';
import { IconExternalLink } from '@tabler/icons-react';

import FreeTable from '@/components/tables/FreeTable';

import type { ServiceRowFrameProps } from './types';

import styles from './index.scss';

const COLSPAN = 4;

/** 跨列单元格里的续行内容（部署结果、日志面板、检查项） */
const ServiceRowExtra = ({ children }: { children: ReactNode }) => (
  <FreeTable.Tr className={styles.extraRow}>
    <FreeTable.Td className={styles.extraCell} colSpan={COLSPAN}>
      {children}
    </FreeTable.Td>
  </FreeTable.Tr>
);

/**
 * 服务表格行外壳：名称 / 描述 / 端口 / 操作四个单元格 + 跨列续行。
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
  ports,
  children,
}: ServiceRowFrameProps) => (
  <>
    <FreeTable.Tr aria-label={label}>
      <FreeTable.Td className={styles.nameCell}>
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
        </div>
      </FreeTable.Td>
      <FreeTable.Td className={styles.descCell}>
        <Text c="dimmed" component="span" size="sm">
          {description}
        </Text>
      </FreeTable.Td>
      <FreeTable.Td className={styles.portCell}>
        {ports ? <span className={styles.port}>{ports}</span> : null}
      </FreeTable.Td>
      <FreeTable.ActionTd className={styles.actionCell}>
        {actions ? (
          <FreeTable.ActionGroup>{actions}</FreeTable.ActionGroup>
        ) : null}
      </FreeTable.ActionTd>
    </FreeTable.Tr>
    {children ? <ServiceRowExtra>{children}</ServiceRowExtra> : null}
  </>
);

export default ServiceRowFrame;
