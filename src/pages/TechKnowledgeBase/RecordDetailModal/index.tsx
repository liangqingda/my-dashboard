import { ScrollArea } from '@mantine/core';

import FreeModal from '@/components/modals/FreeModal';

import RecordDetailBody from '../RecordDetailBody';

import type { RecordDetailModalProps } from './types';

import styles from './index.scss';

/**
 * 技术记录详情弹窗（业务弹窗）：外壳与翻页、计数、全屏都交给 `FreeModal`，
 * 这里只决定标题与正文挂载。详情正文按 ID 取，`key={recordId}` 保证换一条记录就重新挂载、不会串数据。
 */
const RecordDetailModal = ({
  recordId,
  title,
  nav,
  onClose,
}: RecordDetailModalProps) => (
  <FreeModal
    closeButton
    closeLabel="关闭记录详情"
    nav={recordId === null ? undefined : nav}
    onClose={onClose}
    opened={recordId !== null}
    size="min(860px, 94vw)"
    title={title ?? '记录详情'}
  >
    {recordId === null ? null : (
      <ScrollArea className={styles.scroll} scrollbars="y" type="auto">
        <div className={styles.paper}>
          <RecordDetailBody key={recordId} recordId={recordId} />
        </div>
      </ScrollArea>
    )}
  </FreeModal>
);

export default RecordDetailModal;
