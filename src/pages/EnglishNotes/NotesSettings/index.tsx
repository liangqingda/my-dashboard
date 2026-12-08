/**
 * 英语笔记页的列表设置：header 那颗齿轮图标 + 就近弹层。
 *
 * 目前只有「分组显示」一项：打开后看板按分类成列、表格按分类切段，
 * 标熟归档的笔记自成一列 / 一段并固定排最后；关掉就回到平列 / 平铺。
 * 偏好由页面持有并持久化（见 `hooks/useNotesGrouped.ts`），这里只排字段、只回调。
 *
 * 字段外观走 `FreePanelGroup` / `FreePanelField`，与文件页的设置面板同一套；
 * 开关用 `Switch`——它表达「某个开关现在是什么状态」，不是「选中了哪些」。
 */

import { Switch } from '@mantine/core';
import { IconSettings } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import FreePanelField from '@/components/panels/FreePanelField';
import FreePanelGroup from '@/components/panels/FreePanelGroup';

import type { NotesSettingsProps } from './types';

import styles from './index.scss';

const ICON_SIZE = 16;
const ICON_STROKE = 1.9;

/** 弹层宽度：一个字段一行，字段的标题与开关排得开又不空荡 */
const PANEL_WIDTH = 288;

const NotesSettings = ({
  grouped,
  onGroupedChange,
  onOpenChange,
  opened,
}: NotesSettingsProps) => (
  <IconPopoverButton
    active={grouped}
    hint={grouped ? '列表设置（已按分类分组）' : '列表设置'}
    icon={<IconSettings size={ICON_SIZE} stroke={ICON_STROKE} />}
    label="列表设置"
    onChange={onOpenChange}
    opened={opened}
    width={PANEL_WIDTH}
  >
    <FreePanelGroup title="列表">
      <FreePanelField label="分组显示">
        <Switch
          checked={grouped}
          label="按分类分组"
          onChange={(event) => onGroupedChange(event.currentTarget.checked)}
          size="xs"
        />
      </FreePanelField>
      <p className={styles.hint}>
        已掌握的笔记自成一列 / 一段，排在分类之后。
      </p>
    </FreePanelGroup>
  </IconPopoverButton>
);

export default NotesSettings;
