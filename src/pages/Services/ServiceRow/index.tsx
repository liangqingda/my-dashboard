import { memo } from 'react';
import { Button } from '@mantine/core';
import {
  IconBrandGithub,
  IconPlayerPlay,
  IconPlayerStop,
  IconRefresh,
} from '@tabler/icons-react';

import { ACTION_LABELS } from '@/services/constants';

import { PRIMARY_ACTION_TONES } from '../constants';
import ServiceLogPanel from '../ServiceLogPanel';
import ServiceRowFrame from '../ServiceRowFrame';
import ServiceStatusPill from '../ServiceStatusPill';
import {
  canOpenService,
  deriveStatusView,
  formatServicePorts,
  resolvePrimaryAction,
} from '../utils';
import type { PrimaryServiceAction } from '../types';

import type { ServiceRowProps } from './types';

import frameStyles from '../ServiceRowFrame/index.scss';
import styles from './index.scss';

/** 主操作按钮的图标：停止 / 启动 / 重启 */
const PRIMARY_ACTION_GLYPHS: Record<
  PrimaryServiceAction,
  typeof IconPlayerStop
> = {
  start: IconPlayerPlay,
  stop: IconPlayerStop,
  restart: IconRefresh,
};

/** 单个服务：状态与启停操作；展开的日志面板交给 ServiceLogPanel */
const ServiceRow = ({
  service,
  busy,
  offline,
  onStart,
  onStop,
  onRestart,
}: ServiceRowProps) => {
  const primaryAction = resolvePrimaryAction(service);
  const PrimaryGlyph = PRIMARY_ACTION_GLYPHS[primaryAction];
  const primaryLabel = ACTION_LABELS[primaryAction];
  const disabled = offline || Boolean(busy[service.id]);
  const openable = canOpenService(service);
  const ports = formatServicePorts(service);
  const statusView = deriveStatusView({
    build: service.build,
    running: service.running,
  });
  /**
   * 运行中但编译失败时，停止按钮旁再给一个独立的重启入口；
   * 工作台自身不允许停止，主按钮已经是重启，不用再重复
   */
  const showRestartShortcut =
    service.running && service.canStop && service.build === 'fail';

  const runPrimary = (id: string) => {
    if (primaryAction === 'start') {
      onStart(id);
      return;
    }

    if (primaryAction === 'stop') {
      onStop(id);
      return;
    }

    onRestart(id);
  };

  return (
    <ServiceRowFrame
      actions={
        <>
          {service.repo && (
            <a
              aria-label={`${service.name} GitHub 仓库`}
              className={styles.repo}
              href={service.repo}
              rel="noreferrer"
              target="_blank"
            >
              <IconBrandGithub aria-hidden="true" size={17} />
            </a>
          )}
          {showRestartShortcut && (
            <Button
              aria-label={`重启 ${service.name}`}
              disabled={disabled}
              leftSection={<IconRefresh size={14} />}
              loading={busy[service.id] === 'restart'}
              onClick={() => onRestart(service.id)}
              size="xs"
              variant="light"
            >
              重启
            </Button>
          )}
          <Button
            aria-label={`${primaryLabel} ${service.name}`}
            color={PRIMARY_ACTION_TONES[primaryAction]}
            disabled={disabled}
            leftSection={<PrimaryGlyph size={14} />}
            loading={busy[service.id] === primaryAction}
            onClick={() => runPrimary(service.id)}
            size="xs"
            variant="light"
          >
            {primaryLabel}
          </Button>
        </>
      }
      badges={
        <>
          {service.autoStart && (
            <span className={frameStyles.autoStart}>开机自启</span>
          )}
          <ServiceStatusPill compact view={statusView} />
        </>
      }
      description={service.description}
      href={openable ? service.url : null}
      label={service.name}
      ports={ports}
      title={service.name}
    >
      <ServiceLogPanel offline={offline} service={service} />
    </ServiceRowFrame>
  );
};

export default memo(ServiceRow);
