/**
 * 工具卡片：白卡浮在凹槽上——左上角一枚大图标（有 App 图标就用 App 的，没有用分组图标），
 * 图标右边是标题、与图标顶边对齐；标题下面一行是产物包体积 + 最近一次运行的时间，再下面是说明；
 * 右上角两颗动作（日志 / 安装）。
 *
 * 整块卡片都是「点一下就装」的入口，所以正文那一块是 `UnstyledButton`；两颗动作是它的兄弟节点、
 * 压在右上角，点动作不会穿透到正文（兄弟之间不冒泡）。安装进行中安装按钮转圈，
 * 日志按钮照常可点：它看的是最近一次记录，正在跑的那次就是最新一条。
 */

import { Text, UnstyledButton } from '@mantine/core';
import { IconDeviceMobileDown, IconHistory } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import TileMetaDivider from '@/components/panels/TileMetaDivider';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { isDarwinLocal } from '@/utils/app-mode';
import { cx } from '@/utils/cx';
import { formatBytes } from '@/utils/format';

import { GROUP_ICONS } from '../constants';

import type { ToolCardProps } from './types';
import { resolveRunMeta } from './utils';

import styles from './index.scss';

const ToolCard = ({
  anotherRunning,
  entry,
  onInstall,
  onOpenLog,
  run,
  running,
}: ToolCardProps) => {
  /** 仅 macOS 链路的命令在别的本机上不给可执行入口（日志照旧能看） */
  const blocked = entry.platform === 'darwin' && !isDarwinLocal();
  const installDisabled = blocked || running || anotherRunning;
  const meta = resolveRunMeta(run, blocked);
  const GroupIcon = GROUP_ICONS[entry.group];
  /** 成品图标地址；`null` 就退回分组图标 */
  const { iconUrl, sizeBytes } = entry;
  /** 安装按钮的 tip：有段的命令把几段都点出来，免得只有一个笼统的「安装」 */
  const installLabel =
    entry.targets.length === 0
      ? '安装'
      : `安装到 ${entry.targets.map(({ label }) => label).join(' / ')}`;

  return (
    <div className={styles.card}>
      <UnstyledButton
        aria-label={`${entry.title}：${blocked ? '只能在 macOS 上执行' : '点击开始安装'}`}
        className={styles.body}
        disabled={installDisabled}
        onClick={onInstall}
        type="button"
      >
        <span className={styles.head}>
          <span className={cx(styles.chip, iconUrl !== null && styles.chipApp)}>
            {iconUrl === null ? (
              <GroupIcon aria-hidden="true" size={24} />
            ) : (
              <img alt="" className={styles.chipImage} draggable={false} src={iconUrl} />
            )}
          </span>
          {/* 图标右侧那一列：标题与图标顶边对齐，体积 + 时间紧贴标题下面 */}
          <span className={styles.titleBlock}>
            <FreeTruncatedText
              className={styles.name}
              ellipsis="end"
              position="top"
              text={entry.title}
            />
            {meta === null ? null : (
              <span className={styles.meta}>
                {sizeBytes !== null && sizeBytes > 0 ? (
                  <>
                    <span>{formatBytes(sizeBytes)}</span>
                    <TileMetaDivider />
                  </>
                ) : null}
                {meta.kind === 'blocked' ? meta.text : meta.time}
              </span>
            )}
          </span>
        </span>
        <Text className={styles.description} component="span">
          {entry.description}
        </Text>
      </UnstyledButton>

      <div className={styles.actions}>
        <FreeIconAction label="查看最近一次日志" onClick={onOpenLog}>
          <IconHistory aria-hidden="true" size={16} />
        </FreeIconAction>
        <FreeIconAction
          ariaBusy={running}
          disabled={installDisabled}
          label={running ? '正在安装' : installLabel}
          loading={running}
          onClick={onInstall}
          tone="accent"
        >
          <IconDeviceMobileDown aria-hidden="true" size={16} />
        </FreeIconAction>
      </div>
    </div>
  );
};

export default ToolCard;
