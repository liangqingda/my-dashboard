/**
 * 技术笔记页的列表设置：header 那颗齿轮图标 + 就近弹层。
 *
 * 只有一档偏好：「分组展示」平铺 / 分组，两种布局一眼可切（与方案页、英语笔记页同一口径）。
 * 分组后固定按分类切一级段、再按 `study/<分类>/<目录>/…` 的层级往下分
 * （`study/database/表.md` 与 `study/database/表/…md` 并成「表」这一级段，更深的目录继续往下分层），
 * 不给依据或细分开关——分类与层级都由目录本身表达，多摆一个档位只是让人多选一次。
 *
 * 偏好由页面持有并持久化（见 `hooks/useStudyGrouping.ts`），这里只排字段、只回调；
 * 怎么切段、段按什么顺序排在 `utils/groups.ts`。
 */

import { SegmentedControl } from '@mantine/core';
import { IconSettings } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelField from '@/components/panels/FreePanelField';
import FreePanelGroup from '@/components/panels/FreePanelGroup';

import type { StudySettingsProps } from './types';

const ICON_SIZE = 16;
const ICON_STROKE = 1.9;

/** 弹层宽度：只有一个字段，比带开关的面板窄一点才不空荡 */
const PANEL_WIDTH = 240;

/** 分组展示的两档文案：平铺为默认，分组按分类与目录层级切段 */
const GROUPED_OPTIONS = [
  { label: '平铺', value: 'flat' },
  { label: '分组', value: 'grouped' },
];

const StudySettings = ({
  grouped,
  onGroupedChange,
  onOpenChange,
  opened,
}: StudySettingsProps) => (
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
      <FreePanelGroup title="列表">
        <FreePanelField label="分组展示">
          <SegmentedControl
            data={GROUPED_OPTIONS}
            fullWidth
            onChange={(value) => onGroupedChange(value === 'grouped')}
            size="xs"
            value={grouped ? 'grouped' : 'flat'}
          />
        </FreePanelField>
      </FreePanelGroup>
    </FreePanelBody>
  </IconPopoverButton>
);

export default StudySettings;
