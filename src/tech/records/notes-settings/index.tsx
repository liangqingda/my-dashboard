/**
 * 技术笔记页的列表设置：header 那颗齿轮图标 + 就近弹层。
 *
 * 一行外观偏好：视图形态（网格 / 表格）。网格与表格都是文件夹式浏览
 * （分类组 → 分类 → 记录），条目就是记录本身，不分段，所以面板里没有「分组展示」这一档。
 *
 * 偏好由页面持有并持久化（见 `@/hooks/useNotesViewMode`），这里只排字段、只回调；
 * 外观与文案来自公共 `ViewModeFields`，与另外几个笔记页同一套。
 */

import { IconSettings } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import FreePanelBody from '@/components/panels/FreePanelBody';
import ViewModeFields from '@/components/panels/ViewModeFields';
import type { ViewModeOption } from '@/components/panels/ViewModeFields/types';

import type { TechViewMode } from '../constants';

import type { NotesSettingsProps } from './types';

const ICON_SIZE = 16;
const ICON_STROKE = 1.9;

/** 弹层宽度：两行字段，标题与分段按钮排得开又不空荡 */
const PANEL_WIDTH = 288;

/** 视图形态的两档：网格在前，也是默认档（与文件页同一顺序） */
const VIEW_OPTIONS: ViewModeOption<TechViewMode>[] = [
  { label: '网格', value: 'grid' },
  { label: '表格', value: 'table' },
];

const NotesSettings = ({
  onOpenChange,
  onViewChange,
  opened,
  view,
}: NotesSettingsProps) => (
  <IconPopoverButton
    icon={<IconSettings size={ICON_SIZE} stroke={ICON_STROKE} />}
    label="列表设置"
    onChange={onOpenChange}
    opened={opened}
    width={PANEL_WIDTH}
  >
    <FreePanelBody>
      <ViewModeFields
        onViewChange={onViewChange}
        view={view}
        viewOptions={VIEW_OPTIONS}
      />
    </FreePanelBody>
  </IconPopoverButton>
);

export default NotesSettings;
