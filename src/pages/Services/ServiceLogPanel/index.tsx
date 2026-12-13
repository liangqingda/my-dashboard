/**
 * 服务日志面板：折叠开关 + 清空，展开后按固定间隔跟踪日志尾巴。
 */

import {
  Button,
  Group,
  Loader,
  Text,
  UnstyledButton,
} from '@mantine/core';
import {
  IconChevronDown,
  IconChevronUp,
  IconTrash,
} from '@tabler/icons-react';

import { useStoredState } from '@/hooks/useStoredState';
import { FLAG_CODEC } from '@/utils/local-storage';

import { useServiceLog } from '../hooks/useServiceLog';
import { resolveLogContent } from '../utils';

import { logExpandedStorageKey } from './constants';
import type { ServiceLogPanelProps } from './types';

import styles from './index.scss';

const ServiceLogPanel = ({ offline, service }: ServiceLogPanelProps) => {
  /** 展开状态按服务分开记：刷新后哪些服务的日志面板开着，仍然开着 */
  const [expanded, setExpanded] = useStoredState(
    logExpandedStorageKey(service.id),
    FLAG_CODEC,
  );
  const { log, loading, error, clearing, clear } = useServiceLog({
    enabled: expanded && !offline,
    serviceId: service.id,
  });
  const logContent = resolveLogContent(log, loading);

  return (
    <>
      <div className={styles.bar}>
        <UnstyledButton
          aria-controls={`log-${service.id}`}
          aria-expanded={expanded}
          className={styles.toggle}
          onClick={() => setExpanded(!expanded)}
          type="button"
        >
          日志
          {expanded ? (
            <IconChevronUp aria-hidden="true" size={14} />
          ) : (
            <IconChevronDown aria-hidden="true" size={14} />
          )}
        </UnstyledButton>
        {expanded && (
          <Text c="dimmed" size="xs">
            {offline ? '已暂停更新' : '每 2 秒更新'}
            {loading && !offline && (
              <Loader className={styles.loader} size={10} />
            )}
          </Text>
        )}
      </div>
      {expanded && (
        <div id={`log-${service.id}`}>
          <Group gap="xs" justify="space-between" mt="xs">
            <Text c="dimmed" size="xs">
              运行日志
            </Text>
            <Button
              aria-label={`清空 ${service.name} 运行日志`}
              color="red"
              disabled={offline || service.build === 'starting'}
              leftSection={<IconTrash size={13} />}
              loading={clearing}
              onClick={() => void clear()}
              size="xs"
              variant="subtle"
            >
              清空日志
            </Button>
          </Group>
          {error && (
            <Text c="red" role="alert" size="xs">
              {error}
            </Text>
          )}
          <pre
            aria-label={`${service.name} 日志内容`}
            className={styles.log}
            tabIndex={0}
          >
            {logContent}
          </pre>
        </div>
      )}
    </>
  );
};

export default ServiceLogPanel;
