/**
 * 目录扫描附带的系统指标归一化：卷剩余空间与本机内存。
 * 与条目归一化分开，`normalize.ts` 只留目录清单自身的字段。
 */

import { isObject } from '@/utils/is-object';

import type { DirSpace, MemorySpace, VolumeSpace } from '../types';

import { asString } from './normalize-primitives';

/** 归一化一个卷的剩余空间；挂载点或可用字节缺失时按「读不到」返回 null */
const normalizeVolume = (raw: unknown): VolumeSpace | null => {
  if (!isObject(raw)) {
    return null;
  }

  const mountPoint = asString(raw.mountPoint);
  const { freeBytes } = raw;

  if (
    !mountPoint ||
    typeof freeBytes !== 'number' ||
    !Number.isFinite(freeBytes)
  ) {
    return null;
  }

  return { freeBytes, mountPoint, name: asString(raw.name) || null };
};

/** 归一化卷空间：启动卷读不到就整份当作没有，外接卷读不到只丢那一卷 */
export const normalizeSpace = (raw: unknown): DirSpace | null => {
  if (!isObject(raw)) {
    return null;
  }

  const system = normalizeVolume(raw.system);

  return system === null
    ? null
    : {
        external: normalizeVolume(raw.external),
        externalVolumes: Array.isArray(raw.externalVolumes)
          ? raw.externalVolumes.map(normalizeVolume).filter((volume): volume is VolumeSpace => volume !== null)
          : [],
        system,
      };
};

/** 可选的字节数：缺失 / 负数 / 非数一律按读不到返回 null */
const asOptionalSize = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : null;

/** 归一化本机内存：总量或可用量不合格时按「读不到」返回 null，压缩页与交换各自可缺 */
export const normalizeMemory = (raw: unknown): MemorySpace | null => {
  if (!isObject(raw)) {
    return null;
  }

  const { totalBytes, freeBytes } = raw;

  if (
    typeof totalBytes !== 'number' ||
    !Number.isFinite(totalBytes) ||
    totalBytes <= 0 ||
    typeof freeBytes !== 'number' ||
    !Number.isFinite(freeBytes) ||
    freeBytes < 0
  ) {
    return null;
  }

  const swapTotalBytes = asOptionalSize(raw.swapTotalBytes);
  const swapUsed = asOptionalSize(raw.swapUsedBytes);

  return {
    compressedBytes: asOptionalSize(raw.compressedBytes),
    freeBytes: Math.min(freeBytes, totalBytes),
    swapTotalBytes,
    swapUsedBytes:
      swapTotalBytes === null || swapUsed === null
        ? null
        : Math.min(swapUsed, swapTotalBytes),
    totalBytes,
  };
};
