import { useState } from 'react';
import { Button, Text, UnstyledButton } from '@mantine/core';
import { IconGripVertical, IconStack2 } from '@tabler/icons-react';

import FreeTruncatedText from '@/components/texts/FreeTruncatedText';
import { cx } from '@/utils/cx';

import { entryIcon } from '../utils/entry-icon';
import { hasDragPaths, readDragPaths, writeDragPayload } from '../utils/drag-image';

import type { PendingTrayProps } from './types';

import styles from './index.scss';

/**
 * 待拖拽区：贴在侧栏右缘的一列（从顶栏下沿到窗口底），攒好的一批条目竖着排在里面；
 * 它是**让位**而不是浮层：页面外壳按 `leadingInset` 把正文整体推到它右边，内容不被压住。
 * 位置与宽度全由样式表定（`--app-shell-navbar-offset` / `--page-lead-width`，见 `index.scss`
 * 与 `README.md`「位置」），不实测侧栏。
 *
 * - **除 header 外整块都是热区**：拖这块区域 = 整批进移动弹窗，不要求落在空白处；
 * - **收：从列表拖过来的条目**在板上松手就收进来（拖拽进行中整块亮成落点）；
 * - **点某一项**：当场移出待拖拽区（不挂 hover 叉号，也不支持单独拖它）；
 * - 顶部右侧一枚「清空」。
 *
 * 攒下东西以后列表的点击 / 拖拽语义会变（点条目＝加入 / 移出、拖条目先往这儿拖），
 * 这条只负责展示、收件与整批拖起；那份语义归 `useDragPending`。
 */
const PendingTray = ({
  entries,
  armed = false,
  dragAllDisabled = false,
  hidden = false,
  onClear,
  onDragAll,
  onDragEnd,
  onDropPaths,
  placeholderPath = null,
  onRemove,
  onSelectAll,
  closed = false,
}: PendingTrayProps) => {
  /** 正有东西拖在板上（拖拽经过），用于给整块加一圈落点边 */
  const [over, setOver] = useState(false);

  /** 整块的落点态：列表正拖过来（`armed`）或指针正压在板上（`over`）都算 */
  const dropActive = armed || over;

  return (
    <div
      aria-hidden={hidden || closed}
      aria-label="待拖拽区"
      className={cx(
        styles.tray,
        hidden && styles.hidden,
        dropActive && styles.armed,
        closed && styles.closed,
      )}
      onDragEnter={() => setOver(true)}
      onDragLeave={(event) => {
        // 在面板内部从一块挪到另一块不算离开；真出了面板才收高亮
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) {
          return;
        }

        setOver(false);
      }}
      onDragOver={(event) => {
        const { dataTransfer } = event;

        if (!hasDragPaths(dataTransfer)) {
          return;
        }

        event.preventDefault();
        dataTransfer.dropEffect = 'move';
        setOver(true);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);

        const paths = readDragPaths(event.dataTransfer);

        if (paths.length > 0) {
          onDropPaths(paths);
        }
      }}
      role="region"
    >
      <div className={styles.head}>
        <Text className={styles.title} size="sm">
          <IconStack2 aria-hidden="true" className={styles.titleIcon} size={14} stroke={1.8} />
          {entries.length} 项待移动
        </Text>
      </div>

      <div className={styles.main} data-pending-drop="true">
        <div className={styles.chips}>
          {entries.map((entry) => {
            const Icon = entryIcon(entry);

            return (
              <UnstyledButton
                aria-label={`从待拖拽区移除 ${entry.name}`}
                className={cx(styles.chip, entry.path === placeholderPath && styles.placeholder)}
                data-pending-chip={entry.path}
                key={entry.path}
                onClick={(event) =>
                  onRemove(entry, event.currentTarget.getBoundingClientRect())
                }
              >
                {/* 内容单独一层：落进空位时由它做「由小到大」的显形，边框与底色照旧属于整格 */}
                <span className={styles.chipBody}>
                  <Icon aria-hidden="true" className={styles.chipIcon} size={15} stroke={1.2} />
                  <FreeTruncatedText
                    className={styles.chipName}
                    ellipsis="end"
                    text={entry.name}
                  />
                </span>
              </UnstyledButton>
            );
          })}
        </div>
      </div>

      <div className={styles.foot}>
        <Button
          className={styles.dragAll}
          disabled={dragAllDisabled}
          draggable={!dragAllDisabled}
          fullWidth
          leftSection={<IconGripVertical size={16} stroke={1.6} />}
          onDragEnd={() => {
            setOver(false);
            onDragEnd();
          }}
          onDragStart={(event) => {
            writeDragPayload(
              event.dataTransfer,
              entries.map((entry) => entry.path),
            );
            onDragAll();
          }}
          variant="filled"
        >
          拖拽全部
        </Button>
        <div className={styles.footRow}>
          <Button flex={1} onClick={onSelectAll} px="xs" size="xs" variant="default">
            选择全部
          </Button>
          <Button flex={1} onClick={onClear} px="xs" size="xs" variant="subtle">
            取消
          </Button>
        </div>
      </div>
    </div>
  );
};

export default PendingTray;
