/**
 * 隔空投送按钮：点一下把文件交给系统的 AirDrop 面板。
 *
 * 三件事只在这里定义：**什么时候出现**（`canAirDrop()`——macOS 且宿主带本机接口，
 * 其它情况整颗不渲染）、**动作**（请求中间件，由服务端起原生助手画面板）、
 * **反馈**（面板可能弹在浏览器后面，成功与失败各给一句提示，不静默）。
 *
 * 点击吞掉冒泡：它嵌在「整张瓦片 / 整行可点」的列表里，投送不该顺带打开那一条。
 * 系统面板挑设备、发送进度与结果都归系统，按钮在这之后不持有任何状态。
 */

import { useState } from 'react';
import type { MouseEvent } from 'react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import { airdropDisplayName, requestAirDrop } from '@/utils/airdrop';
import { canAirDrop } from '@/utils/app-mode';
import { notify } from '@/utils/notify';

import IconAirDrop from './IconAirDrop';
import type { AirDropButtonProps } from './types';

/** 同一时刻只留一条投送提示：连点几次不叠一摞 */
const NOTICE_ID = 'files-airdrop';

const AirDropButton = ({
  className,
  iconSize = 16,
  label = '隔空投送',
  size = 'sm',
  targets,
  tipDark = false,
}: AirDropButtonProps) => {
  const [sending, setSending] = useState(false);

  /** 不支持的宿主（非 macOS / 纯静态托管）整颗不出现 */
  if (!canAirDrop()) {
    return null;
  }

  const handleClick = async (event: MouseEvent<HTMLButtonElement>): Promise<void> => {
    event.stopPropagation();

    if (sending) {
      return;
    }

    setSending(true);

    try {
      await requestAirDrop(targets);

      /*
       * 系统面板只摆缩略图、不写文件名（那是系统画的），
       * 所以文件名写进提示里：一份报名字，多份报份数。
       */
      notify({
        id: NOTICE_ID,
        message:
          targets.length === 1
            ? `已把「${airdropDisplayName(targets[0])}」放进隔空投送面板，选一台接收设备`
            : `已把 ${targets.length} 份文件放进隔空投送面板，选一台接收设备`,
      });
    } catch (error) {
      notify({
        color: 'red',
        id: NOTICE_ID,
        message: error instanceof Error ? error.message : '隔空投送失败',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <FreeIconAction
      className={className}
      label={label}
      loading={sending}
      onClick={(event) => void handleClick(event)}
      size={size}
      tipDark={tipDark}
      tooltipLabel="隔空投送"
    >
      <IconAirDrop size={iconSize} />
    </FreeIconAction>
  );
};

export default AirDropButton;
