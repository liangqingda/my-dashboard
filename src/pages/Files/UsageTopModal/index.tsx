import { Group, Loader, ScrollArea, Stack, Text } from '@mantine/core';

import FreeModal from '@/components/modals/FreeModal';
import FreeTruncatedText from '@/components/texts/FreeTruncatedText';

import { formatFileSize } from '../utils/files';

import type { UsageTopModalProps } from './types';

import styles from './index.scss';

/** 档位 → 弹窗标题与表头列名；内存按进程、存储按主目录直属条目 */
const KIND_META: Record<
  NonNullable<UsageTopModalProps['kind']>,
  { title: string; nameLabel: string }
> = {
  memory: { nameLabel: '进程', title: '内存占用最高的进程' },
  storage: { nameLabel: '位置', title: '存储占用最高的条目' },
};

/**
 * 占用排行弹窗：标题栏「存储 / 内存」标签点开后，列占用最高的前 10 条，从高到低。
 * 榜单每次打开现取（`useUsageTop`），取数中正文盖加载遮罩；条目不提供结束 / 打开动作，
 * 只做只读排名展示。
 */
const UsageTopModal = ({ kind, items, loading, error, onClose }: UsageTopModalProps) => {
  const meta = kind === null ? null : KIND_META[kind];

  return (
    <FreeModal
      height="auto"
      onClose={onClose}
      opened={kind !== null}
      size={460}
      title={meta?.title ?? '占用排行'}
    >
      <div className={styles.body}>
        {loading ? (
          <Group className={styles.loading} gap="xs" justify="center" wrap="nowrap">
            <Loader size="sm" type="oval" />
            <Text c="dimmed" size="xs">
              正在读取占用排行…
            </Text>
          </Group>
        ) : null}

        {error !== null && !loading ? (
          <Text c="red" size="xs">
            {error}
          </Text>
        ) : null}

        {error === null && !loading && items.length === 0 ? (
          <Text c="dimmed" size="xs">
            没有读到可列出的条目。
          </Text>
        ) : null}

        {items.length > 0 && !loading ? (
          <ScrollArea className={styles.list} type="auto">
            <Stack gap={2}>
              <div className={styles.headRow}>
                <Text c="dimmed" className={styles.rank} size="xs">
                  #
                </Text>
                <Text c="dimmed" className={styles.name} size="xs">
                  {meta?.nameLabel ?? '名称'}
                </Text>
                <Text c="dimmed" className={styles.size} size="xs">
                  占用
                </Text>
              </div>
              {items.map((item, index) => (
                <div className={styles.row} key={`${item.name}-${item.path ?? index}`}>
                  <Text c="dimmed" className={styles.rank} size="xs">
                    {index + 1}
                  </Text>
                  <div className={styles.name}>
                    <Text size="xs">{item.name}</Text>
                    {item.path !== null ? (
                      <FreeTruncatedText
                        className={styles.path}
                        ellipsis="middle"
                        text={item.path}
                      />
                    ) : null}
                  </div>
                  <Text
                    className={styles.size}
                    size="xs"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatFileSize(item.bytes)}
                  </Text>
                </div>
              ))}
            </Stack>
          </ScrollArea>
        ) : null}
      </div>
    </FreeModal>
  );
};

export default UsageTopModal;
