import { useState } from 'react';
import { ScrollArea } from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import FreeModal from '@/components/modals/FreeModal';
import { useModalFullscreen } from '@/components/modals/FreeModal/hooks/useModalFullscreen';
import type { FreeModalDock } from '@/components/modals/FreeModal/types';
import PreviewSwitch from '@/components/panels/PreviewSwitch';
import { useSlideDirection } from '@/components/panels/PreviewSwitch/hooks/useSlideDirection';
import { recordDockId } from '@/dock/utils/dock-content';

import RecordDetailBody from '../RecordDetailBody';
import { RECORD_DETAIL_STORAGE_KEY } from '../constants';

import type { RecordDetailModalProps } from './types';

import styles from './index.scss';

/** header 图标的尺寸与线宽：与其它阅读弹窗同一档 */
const ICON_SIZE = 15;
const ICON_STROKE = 1.9;

/**
 * 记录详情弹窗（业务弹窗）：外壳与翻页、计数、全屏都交给 `FreeModal`，
 * 这里只决定标题、header 操作（删除）、正文与全屏偏好存在哪。
 * 复制入口在正文「记录 ID」那一行（值后面），header 的 `C` 键仍然走同一个 ID。
 * 详情正文按 ID 取，`key={recordId}` 保证换一条记录就重新挂载、不会串数据。
 */
const RecordDetailModal = ({
  confirming = false,
  dockId,
  dockOrigin = 'page',
  nav,
  onClose,
  onRequestDelete,
  recordId,
  title,
}: RecordDetailModalProps) => {
  /**
   * 页面弹窗的全屏是记住的阅读偏好：关掉重开、换一条记录都不重置。
   * 程序坞恢复窗只当这一扇窗的会话态：从普通尺寸出来，不写存储，切到下一条记录也照样铺满。
   */
  const { fullscreen, toggle: toggleFullscreen } = useModalFullscreen(
    RECORD_DETAIL_STORAGE_KEY,
    { session: dockOrigin === 'dock' },
  );
  /** 换块滑动是否进行中：进行中先压住正文的取数转圈，滑完再放出来 */
  const [switching, setSwitching] = useState(false);
  const [slideDirection, stepWithDirection] = useSlideDirection();
  const navWithDirection =
    nav === undefined
      ? undefined
      : {
          ...nav,
          onNext: nav.onNext
            ? () => stepWithDirection('next', () => nav.onNext?.())
            : null,
          onPrevious: nav.onPrevious
            ? () => stepWithDirection('prev', () => nav.onPrevious?.())
            : null,
        };

  /**
   * 程序坞描述：只存 ID 与标题，正文由恢复窗口按 ID 自取（列表摘要里的标题够撑起 header）；
   * 删除确认开着时不让收。
   *
   * `id` 按当前这条记录算（图标激活、X 口径、header 计数都跟它走），
   * 程序坞窗口另外给 `surfaceId` 让开合动画认窗。
   */
  const dock: FreeModalDock | undefined =
    recordId === null
      ? undefined
      : {
          disabled: confirming,
          id: recordDockId(recordId),
          kind: 'record-detail',
          origin: dockOrigin,
          snapshot: { recordId, title: title ?? '记录详情' },
          surfaceId: dockOrigin === 'dock' ? dockId : undefined,
          title: title ?? '记录详情',
        };

  return (
    <FreeModal
      beforeMinimize={fullscreen ? toggleFullscreen : undefined}
      closeButton
      closeLabel="关闭记录详情"
      closeOnEscape={!confirming}
      closeOnSpace={!confirming}
      copy={
        recordId === null
          ? undefined
          : { message: '记录 ID 已复制', text: recordId }
      }
      dock={dock}
      fullscreen={{
        active: fullscreen,
        onToggle: toggleFullscreen,
        showToggle: true,
      }}
      headerTail={
        recordId === null || !onRequestDelete ? undefined : (
          <FreeIconAction
            label="删除这条记录（Delete）"
            onClick={onRequestDelete}
            tone="danger"
          >
            <IconTrash size={ICON_SIZE} stroke={ICON_STROKE} />
          </FreeIconAction>
        )
      }
      nav={recordId === null ? undefined : navWithDirection}
      onClose={onClose}
      onRequestDelete={onRequestDelete ?? null}
      opened={recordId !== null}
      shortcutsEnabled={!confirming}
      size="min(860px, 94vw)"
      title={title ?? '记录详情'}
      trapFocus={!confirming}
    >
      {recordId === null ? null : (
        <PreviewSwitch
          direction={slideDirection}
          enabled
          onSwitchingChange={setSwitching}
          switchKey={recordId}
        >
          <ScrollArea className={styles.scroll} scrollbars="y" type="auto">
            <div className={styles.paper}>
              <RecordDetailBody
                deferLoading={switching}
                key={recordId}
                recordId={recordId}
              />
            </div>
          </ScrollArea>
        </PreviewSwitch>
      )}
    </FreeModal>
  );
};

export default RecordDetailModal;
