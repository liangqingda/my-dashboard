/**
 * 技术笔记页的列表设置：header 那颗齿轮图标 + 就近弹层。
 *
 * 三档偏好都只在分组展示打开后才有意义：
 * - 「分组展示」平铺 / 分组，两种布局一眼可切（与方案页、英语笔记页同一口径）；
 * - 「分组依据」分类 / 更新时间，默认分类；
 * - 「嵌套层级」只在按分类时出现：打开后 `study/database/表.md` 与
 *   `study/database/表/…md` 并成「表」这一级段，再深的目录继续往下分层。
 *
 * 偏好由页面持有并持久化（见 `hooks/useStudyGrouping.ts`），这里只排字段、只回调；
 * 怎么切段、段按什么顺序排在 `utils/groups.ts`。
 */

import { SegmentedControl, Switch } from '@mantine/core';
import { IconSettings } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelField from '@/components/panels/FreePanelField';
import FreePanelGroup from '@/components/panels/FreePanelGroup';

import type { StudyGroupBasis } from '../types';

import type { StudySettingsProps } from './types';

const ICON_SIZE = 16;
const ICON_STROKE = 1.9;

/** 弹层宽度：一个字段一行，字段的标题与两档按钮排得开又不空荡 */
const PANEL_WIDTH = 288;

/** 分组展示的两档文案：平铺为默认，分组按分类切段 */
const GROUPED_OPTIONS = [
  { label: '平铺', value: 'flat' },
  { label: '分组', value: 'grouped' },
];

/** 分组依据的两档：分类是默认，更新时间按月切段 */
const BASIS_OPTIONS = [
  { label: '分类', value: 'category' },
  { label: '更新时间', value: 'updated' },
];

/** 设置按钮的提示：分组开着时把当前依据一起报出来 */
const hintOf = (
  grouped: boolean,
  basis: StudyGroupBasis,
  nested: boolean,
): string => {
  if (!grouped) {
    return '列表设置';
  }

  if (basis === 'updated') {
    return '列表设置（已按更新时间分组）';
  }

  return `列表设置（已按${nested ? '分类层级' : '分类'}分组）`;
};

const StudySettings = ({
  basis,
  grouped,
  nested,
  onBasisChange,
  onGroupedChange,
  onNestedChange,
  onOpenChange,
  opened,
}: StudySettingsProps) => (
  <IconPopoverButton
    active={grouped}
    hint={hintOf(grouped, basis, nested)}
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

        {grouped ? (
          <FreePanelField label="分组依据">
            <SegmentedControl
              data={BASIS_OPTIONS}
              fullWidth
              onChange={(value) => onBasisChange(value as StudyGroupBasis)}
              size="xs"
              value={basis}
            />
          </FreePanelField>
        ) : null}

        {grouped && basis === 'category' ? (
          <FreePanelField inline label="嵌套层级">
            <Switch
              aria-label="按目录层级分组"
              checked={nested}
              onChange={(event) => onNestedChange(event.currentTarget.checked)}
              size="xs"
            />
          </FreePanelField>
        ) : null}
      </FreePanelGroup>
    </FreePanelBody>
  </IconPopoverButton>
);

export default StudySettings;
