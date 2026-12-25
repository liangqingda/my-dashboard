/**
 * 隔空投送：把一批本地文件交给系统的 AirDrop 面板。
 *
 * 只在带本机接口的 macOS 宿主可用（纯静态托管与其它系统没有这条路径）；
 * 请求与回执校验收在这里一份，调用方只给「投哪些文件」。
 */

import type { AirdropTarget } from '@/contracts/files';
import { canAirDrop } from '@/utils/app-mode';
import { fetchJson } from '@/utils/http';

const AIRDROP_ENDPOINT = '/api/files/airdrop';

/**
 * 一份目标给人看的名字：绝对路径与仓库相对路径都取最后一段。
 *
 * 系统那个 AirDrop 面板只画一份缩略图、不写文件名的说法在提示里补上——
 * 面板是系统画的，改不了它写什么。
 */
export const airdropDisplayName = (target: AirdropTarget): string => {
  const value = 'path' in target ? target.path : target.name;
  const parts = value.split('/').filter(Boolean);

  return parts.length === 0 ? value : parts[parts.length - 1];
};

/** 回执里的份数：认不出形状就按失败处理 */
const parseAirdropResult = (payload: unknown): number | null => {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }

  const { count } = payload as { count?: unknown };

  return typeof count === 'number' && Number.isInteger(count) && count > 0
    ? count
    : null;
};

/**
 * 把一批文件递进系统隔空投送面板。
 *
 * @param targets 文件页的绝对路径，或笔记页的「仓库 + 相对路径」
 * @returns 递进面板的文件份数
 */
export const requestAirDrop = (targets: readonly AirdropTarget[]): Promise<number> => {
  if (!canAirDrop()) {
    return Promise.reject(new Error('这台设备不支持隔空投送'));
  }

  return fetchJson(AIRDROP_ENDPOINT, {
    body: { targets },
    failureMessage: '隔空投送失败',
    method: 'POST',
    parse: parseAirdropResult,
    payloadLabel: '隔空投送的回执',
  });
};
