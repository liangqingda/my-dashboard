/**
 * 裁剪设置：header 上的一颗设置图标，点开两件事——裁剪后是覆盖源文件还是另存到所选目录。
 *
 * 选择存进页面命名空间（`<标识>:image-preview`）的 `cropSaveMode` 与 `cropDir`，下次打开沿用它；
 * 两种落点的具体规则写在 `src/pages/Files/README.md` 与弹窗 README 里，面板不再重复解释。
 */

import { useState } from 'react';
import { Button, Group, SegmentedControl } from '@mantine/core';
import { IconSettings } from '@tabler/icons-react';

import IconPopoverButton from '@/components/buttons/IconPopoverButton';
import FreePanelBody from '@/components/panels/FreePanelBody';
import FreePanelField from '@/components/panels/FreePanelField';
import FreePanelGroup from '@/components/panels/FreePanelGroup';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';

import type { ImageCropMode } from '../types';

import styles from './index.scss';

/** 与 header 那排图标同一档 */
const ICON_SIZE = 15;
const ICON_STROKE = 1.8;

/** 两档保存方式：标签本身就说清落点，面板里不再铺说明文字 */
const MODE_OPTIONS = [
  { label: '替换源文件', value: 'replace' },
  { label: '另存新目录', value: 'copy' },
];

/** 裁剪设置的入参 */
export type ImageCropSettingsProps = {
  /** 当前保存方式 */
  mode: ImageCropMode;
  /** `copy` 模式的另存父目录；空串表示回落源文件同级 */
  cropDir: string;
  /** 改保存方式（立即持久化） */
  onChangeMode: (mode: ImageCropMode) => void;
  /** 改另存父目录；空串表示恢复默认（源文件同级） */
  onChangeCropDir: (dir: string) => void;
  /** 弹层是否打开（由弹窗持有：开着时 header 恒可见） */
  opened: boolean;
  /** 开合变化 */
  onChangeOpened: (opened: boolean) => void;
  /** 调系统目录选择框；取消返回 null；不传则路径没有「选择目录」 */
  onPickDir?: () => Promise<string | null>;
  /** 压在媒体画面上，提示固定深底浅字 */
  tipDark?: boolean;
  /** 弹层层级：程序坞窗口里抬到窗口之上 */
  zIndex?: number;
};

const ImageCropSettings = ({
  cropDir,
  mode,
  onChangeCropDir,
  onChangeMode,
  onChangeOpened,
  onPickDir,
  opened,
  tipDark = false,
  zIndex,
}: ImageCropSettingsProps) => {
  /** 目录选择框打开中：按钮转圈并禁用，避免连点弹出两个系统框 */
  const [picking, setPicking] = useState(false);

  /**
   * 选另存目录：用户取消就什么都不改；失败给一条通知，别静默关掉选择框。
   */
  const handlePickDir = async () => {
    if (onPickDir === undefined) {
      return;
    }

    setPicking(true);

    try {
      const dir = await onPickDir();

      if (dir !== null) {
        onChangeCropDir(dir);
      }
    } catch (error) {
      notify({
        autoClose: false,
        color: 'red',
        message: getErrorMessage(error, '选择目录失败，请稍后重试'),
        title: '选择目录失败',
      });
    } finally {
      setPicking(false);
    }
  };

  return (
    <IconPopoverButton
      active={opened}
      hint="设置"
      icon={<IconSettings size={ICON_SIZE} stroke={ICON_STROKE} />}
      label="裁剪设置"
      offset={4}
      onChange={onChangeOpened}
      opened={opened}
      position="bottom"
      tipDark={tipDark}
      width={232}
      zIndex={zIndex}
    >
      <FreePanelBody padding={8}>
        <FreePanelGroup title="裁剪后">
        <FreePanelField label="保存方式" wide>
          <SegmentedControl
            data={MODE_OPTIONS}
            fullWidth
            onChange={(value) => {
              onChangeMode(value === 'copy' ? 'copy' : 'replace');
            }}
            size="xs"
            value={mode}
          />
        </FreePanelField>

        {mode === 'copy' ? (
          <FreePanelField label="存放位置" wide>
            <Group gap="xs" justify="space-between" wrap="nowrap">
              <FreeTruncatedText
                className={styles.dirPath}
                inline
                text={cropDir || '源文件同级（默认）'}
                tipDark={tipDark}
              />
              {onPickDir ? (
                <Button
                  disabled={picking}
                  loading={picking}
                  onClick={() => void handlePickDir()}
                  size="compact-xs"
                  variant="default"
                >
                  选择目录
                </Button>
              ) : null}
            </Group>
          </FreePanelField>
        ) : null}
      </FreePanelGroup>
      </FreePanelBody>
    </IconPopoverButton>
  );
};

export default ImageCropSettings;
