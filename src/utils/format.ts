/**
 * 时间与体积格式化：页面里所有「时刻 / 日期时间 / 字节数」都走这里，保证全站格式一致。
 */

/** 字节数 → 可读体积（B / KB / MB / GB / TB）；负数与 NaN 按 0 处理 */
export const formatBytes = (bytes: number): string => {
  const size = Number.isFinite(bytes) && bytes >= 0 ? bytes : 0;

  if (size < 1024) {
    return `${size} B`;
  }

  const units = ['KB', 'MB', 'GB', 'TB'] as const;
  let value = size / 1024;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[unitIndex]}`;
};

const CLOCK_FORMATTER = new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit',
  hour12: false,
  minute: '2-digit',
});

const TIME_FORMATTER = new Intl.DateTimeFormat('zh-CN', {
  hour: '2-digit',
  hour12: false,
  minute: '2-digit',
  second: '2-digit',
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('zh-CN', {
  day: '2-digit',
  hour: '2-digit',
  hour12: false,
  minute: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const DATE_FORMATTER = new Intl.DateTimeFormat('zh-CN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

/** 接受 ISO 字符串、时间戳或 Date，统一转成 Date；解析不出来返回 null，交给调用方兜底 */
const toDate = (value: string | number | Date): Date | null => {
  if (value === '') {
    return null;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

/** 时分，如 10:23（用于「已保存・10:23」这类短提示） */
export const formatClock = (value: string | number | Date): string => {
  const date = toDate(value);

  return date === null ? '' : CLOCK_FORMATTER.format(date);
};

/** 时分秒，如 10:23:45（用于「上次更新」） */
export const formatTime = (value: string | number | Date): string => {
  const date = toDate(value);

  return date === null ? '' : TIME_FORMATTER.format(date);
};

/** 完整日期时间，如 2026/11/08 10:23（用于最近启动、最近操作） */
export const formatDateTime = (value: string | number | Date): string => {
  const date = toDate(value);

  return date === null ? '' : DATE_TIME_FORMATTER.format(date);
};

/** 只到日期，如 2026/11/08（用于不需要时刻的位置） */
export const formatDate = (value: string | number | Date): string => {
  const date = toDate(value);

  return date === null ? '' : DATE_FORMATTER.format(date);
};

/**
 * 一段时长（秒）摊成 `mm:ss`，满一小时补上小时位，如 `1:58:20`。
 * 与上面几个「时刻」不是一回事：那些按本地钟点格式化一个时间点，这里只排时:分:秒。
 * 非法值（NaN、负数）按 0 处理，避免出现 `NaN:NaN`。
 */
export const formatDuration = (value: number): string => {
  if (!Number.isFinite(value) || value < 0) {
    return '00:00';
  }

  const total = Math.floor(value);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (part: number) => String(part).padStart(2, '0');

  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
};
