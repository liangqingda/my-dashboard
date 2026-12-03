/**
 * 文件浏览页标题栏的那组指标：每个数值按「它在哪一层」各占一条，
 * 标签只说名字，口径与常见错认交给 `hint`（悬停标签由外壳弹）。
 *
 * 存储 = 卷的剩余容量，交换 = SSD 上的 swapfile，压缩 = RAM 里的压缩页：
 * 三者不是同一层，别用「硬盘内存」这类统称把它们混成一条。
 */

import type { MenuContentStat } from '@/layouts/MenuContentLayout';

import {
  MEMORY_PRESSURE_LABELS,
  MEMORY_PRESSURE_THRESHOLDS,
  SPACE_STAT_HINTS,
} from '../constants';
import type {
  DirSpace,
  MemoryPressureLevel,
  MemorySpace,
  UsageTopKind,
} from '../types';

/** 字节数 → 卷的可用空间：两位小数，满 1000 GB 改用 TB（文件体积仍用 `formatFileSize`） */
export const formatAvailableSpace = (bytes: number): string => {
  const size = Number.isFinite(bytes) && bytes >= 0 ? bytes : 0;
  const gb = size / 1024 ** 3;

  if (gb >= 1000) {
    return `${(gb / 1024).toFixed(2)} TB`;
  }

  return `${gb.toFixed(2)} GB`;
};

/** 字节 → GB 数值：负数、NaN 按 0，免得格式化出 `-0.00` */
const toGb = (bytes: number): number =>
  Number.isFinite(bytes) && bytes > 0 ? bytes / 1024 ** 3 : 0;

/**
 * 内存 → 可用 / 总量（GB，总量取整）：`2.35 / 8 GB 可用`。
 * 内存条容量都是整数 GB，总量不必带小数；可用量留两位小数才看得出变化。
 */
export const formatMemorySpace = (memory: MemorySpace): string => {
  const totalGb = toGb(memory.totalBytes);
  const freeGb = Math.min(toGb(memory.freeBytes), totalGb);

  return `${freeGb.toFixed(2)} / ${totalGb.toFixed(0)} GB 可用`;
};

/**
 * 交换空间 → `已用 / 总量`：交换文件按整 GB 分配，总量取整；已用留两位小数才看得出在涨。
 * 这一条说的是落盘的 swapfile，不是内存本身。
 */
export const formatSwapSpace = (usedBytes: number, totalBytes: number): string => {
  const totalGb = toGb(totalBytes);

  return `${Math.min(toGb(usedBytes), totalGb).toFixed(2)} / ${totalGb.toFixed(0)} GB 已用`;
};

/** 压缩页 → 体积：满 1 GB 用两位小数 GB，小块用整数 MB（压缩页通常一两 G） */
export const formatCompressedSize = (bytes: number): string => {
  const gb = toGb(bytes);

  return gb >= 1
    ? `${gb.toFixed(2)} GB`
    : `${(Math.max(bytes, 0) / 1024 ** 2).toFixed(0)} MB`;
};

/** 可用内存占比 → 压力档：阈值收在常量里，标题栏只认这一档结论 */
export const memoryPressureOf = (memory: MemorySpace): MemoryPressureLevel => {
  const ratio =
    memory.totalBytes > 0
      ? Math.min(memory.freeBytes, memory.totalBytes) / memory.totalBytes
      : 0;

  if (ratio >= MEMORY_PRESSURE_THRESHOLDS.lowFrom) {
    return 'low';
  }

  return ratio >= MEMORY_PRESSURE_THRESHOLDS.midFrom ? 'mid' : 'high';
};

/** 交换这一条：总量或已用读不到、或根本没启用交换时整条不出现 */
const describeSwapStat = (memory: MemorySpace): MenuContentStat[] =>
  memory.swapTotalBytes === null ||
  memory.swapUsedBytes === null ||
  memory.swapTotalBytes <= 0
    ? []
    : [
        {
          hint: SPACE_STAT_HINTS.swap,
          label: '交换',
          value: formatSwapSpace(memory.swapUsedBytes, memory.swapTotalBytes),
        },
      ];

/** 压缩页这一条：中间件读不到就不出现 */
const describeCompressedStat = (memory: MemorySpace): MenuContentStat[] =>
  memory.compressedBytes === null
    ? []
    : [
        {
          hint: SPACE_STAT_HINTS.compressed,
          label: '压缩',
          value: formatCompressedSize(memory.compressedBytes),
        },
      ];

/**
 * 内存这一层拆成标题栏的四条：内存本身、交换、压缩页、压力。
 * 压力由可用占比推出，始终有；其余读不到就各自不出现。
 */
const describeMemoryStats = (
  memory: MemorySpace,
  onOpenUsageTop?: (kind: UsageTopKind) => void,
): MenuContentStat[] => [
  {
    hint: SPACE_STAT_HINTS.memory,
    label: '内存',
    onLabelClick:
      onOpenUsageTop === undefined
        ? undefined
        : () => onOpenUsageTop('memory'),
    value: formatMemorySpace(memory),
  },
  ...describeSwapStat(memory),
  ...describeCompressedStat(memory),
  {
    hint: SPACE_STAT_HINTS.pressure,
    label: '压力',
    value: MEMORY_PRESSURE_LABELS[memoryPressureOf(memory)],
  },
];

/**
 * 标题栏右侧的一组指标：存储（卷剩余）、内存、交换、压缩、压力，
 * 当前目录在外接卷上时再追加那一卷。每个数值只标它自己所在的层，
 * 悬停标签的解释由 `hint` 交给外壳弹。读不到的项直接不出现。
 * 「存储」「内存」标签可点开占用排行弹窗，回调按档位收在 `onOpenUsageTop`。
 */
export const describeSpaceStats = (
  space: DirSpace | null,
  memory: MemorySpace | null,
  onOpenUsageTop?: (kind: UsageTopKind) => void,
): MenuContentStat[] => [
  ...(space === null
    ? []
    : [
        {
          hint: SPACE_STAT_HINTS.storage,
          label: '存储',
          onLabelClick:
            onOpenUsageTop === undefined
              ? undefined
              : () => onOpenUsageTop('storage'),
          value: `${formatAvailableSpace(space.system.freeBytes)} 可用`,
        },
      ]),
  ...(memory === null ? [] : describeMemoryStats(memory, onOpenUsageTop)),
  ...(space === null || space.external === null
    ? []
    : [
        {
          hint: SPACE_STAT_HINTS.external,
          label:
            space.external.name === null
              ? '外接盘'
              : `外接盘 ${space.external.name}`,
          value: `${formatAvailableSpace(space.external.freeBytes)} 可用`,
        },
      ]),
];
