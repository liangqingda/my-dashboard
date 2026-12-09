/**
 * 英语笔记页的列表设置：header 那颗齿轮图标 + 就近弹层。
 *
 * 目前只有「分组显示」一项：打开后看板按分类成列、表格按分类切段，
 * 标熟归档的笔记自成一列 / 一段并固定排最后；关掉就回到平列 / 平铺。
 * 偏好由页面持有并持久化（见 `hooks/useNotesGrouped.ts`），这里只排字段、只回调。
 *
 * 字段外观照文件页设置面板那一套：`FreePanelGroup` / `FreePanelField` 装壳，
 * 「分组展示」用分段按钮的「平铺 / 分组」两档——与文件页同一个口径，
 * 两种布局一眼可切，而不是一个开关让人猜开的是哪一种。
 * 字段下面不再挂解释文字：两档的名字已经把差别说完，多一行小字只是噪音。
 */

import { SegmentedControl } from '@mantine/core';
import { IconSettings } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelField from '@/components/panels/FreePanelField';
import FreePanelGroup from '@/components/panels/FreePanelGroup';

import type { NotesSettingsProps } from './types';

const ICON_SIZE = 16;
const ICON_STROKE = 1.9;

/** 弹层宽度：一个字段一行，字段的标题与两档按钮排得开又不空荡 */
const PANEL_WIDTH = 288;

/** 分组展示的两档文案：平铺为默认，分组按分类切段（与文件页一致） */
const GROUPED_OPTIONS = [
  { label: '平铺', value: 'off' },
  { label: '分组', value: 'on' },
];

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
    <FreePanelBody>
      <FreePanelGroup title="外观">
        <FreePanelField label="分组展示">
          <SegmentedControl
            data={GROUPED_OPTIONS}
            fullWidth
            onChange={(value) => onGroupedChange(value === 'on')}
            size="xs"
            value={grouped ? 'on' : 'off'}
          />
        </FreePanelField>
      </FreePanelGroup>
    </FreePanelBody>
  </IconPopoverButton>
);

export default NotesSettings;
