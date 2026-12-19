/**
 * 公考页的列表设置：header 那颗齿轮图标 + 就近弹层，只有「视图形态」一行。
 *
 * 看板（按科目分列）/ 表格平铺 / 文件夹网格三档，与另外三个笔记页同一套面板。
 * 这一页没有「分组展示」这一档——看板本来就是按科目分列、表格不切段，
 * 分类筛选又在标题栏的筛选面板里，不再多摆一个开关。
 *
 * 偏好由页面持有并持久化（见 `@/hooks/useNotesViewMode`），这里只排字段、只回调。
 */

import { IconSettings } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import FreePanelBody from '@/components/panels/FreePanelBody';
import ViewModeFields from '@/components/panels/ViewModeFields';
import type { ViewModeOption } from '@/components/panels/ViewModeFields/types';

import type { GovJobViewMode } from '../constants';

import type { NotesSettingsProps } from './types';

const ICON_SIZE = 16;
const ICON_STROKE = 1.9;

/** 弹层宽度：只有一行字段，比带分组的面板窄一点才不空荡 */
const PANEL_WIDTH = 240;

/** 视图形态的三档：看板是默认档，网格排最后（从「按列读」到「按文件夹翻」由密到疏） */
const VIEW_OPTIONS: ViewModeOption<GovJobViewMode>[] = [
  { label: '看板', value: 'board' },
  { label: '表格', value: 'table' },
  { label: '网格', value: 'grid' },
];

const NotesSettings = ({
  onOpenChange,
  onViewChange,
  opened,
  view,
}: NotesSettingsProps) => (
  <IconPopoverButton
    hint="列表设置"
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
