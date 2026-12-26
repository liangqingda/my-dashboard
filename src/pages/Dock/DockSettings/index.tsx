/**
 * 程序坞页标题栏的「设置」图标按钮：点开一扇就近弹层，目前只有一项
 * ——坞窗「上一个 / 下一个」的切换范围（组内 / 全部）。
 *
 * 值本身住在全站设置（`@/settings` 的 `dockStepScope`），这里只当入口：
 * 读 `settings`、改动走 `update`，不另存一份，所以坞窗、坞条与这一页读的是同一个值。
 * 判据与消费点见 [`src/dock/README.md`](../../../dock/README.md) 的「计数与快捷键」。
 */

import { useState } from 'react';
import { SegmentedControl } from '@mantine/core';
import { IconSettings } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelField from '@/components/panels/FreePanelField';
import FreePanelGroup from '@/components/panels/FreePanelGroup';
import { useSettings } from '@/settings/hooks/useSettings';
import type { DockStepScope } from '@/settings/types';

/** 与同排图标同档的尺寸 / 线宽（与文件页标题栏那几颗一致） */
const ICON_SIZE = 16;
const ICON_STROKE = 1.9;

/**
 * 切换范围的两档文案：
 * `group` 是程序坞页上它所在的那一段（同页面、同文件夹链），`all` 跨组切整条程序坞。
 */
const DOCK_STEP_SCOPE_OPTIONS = [
  { label: '组内', value: 'group' },
  { label: '全部', value: 'all' },
];

/** 一项设置也按「组 + 字段」排：以后往这一页加第二项时直接往组里追加 */
const DockSettings = () => {
  const [opened, setOpened] = useState(false);
  const { settings, update } = useSettings();

  return (
    <IconPopoverButton
      icon={<IconSettings size={ICON_SIZE} stroke={ICON_STROKE} />}
      label="程序坞设置"
      onChange={setOpened}
      opened={opened}
    >
      <FreePanelBody>
        <FreePanelGroup title="程序坞">
          <FreePanelField label="切换范围" wide>
            <SegmentedControl
              data={DOCK_STEP_SCOPE_OPTIONS}
              fullWidth
              onChange={(value) =>
                update({ dockStepScope: value as DockStepScope })
              }
              size="xs"
              value={settings.dockStepScope}
            />
          </FreePanelField>
        </FreePanelGroup>
      </FreePanelBody>
    </IconPopoverButton>
  );
};

export default DockSettings;
