/**
 * 「照片」图库的资产元数据：借「照片」App 的脚本接口拿全库清单。
 *
 * 为什么不用扫文件：库里大部分资产只存在 iCloud，本机 `originals` 只有已下载的少数，
 * 剩下的只有 `resources/derivatives` 里的低清派生图；要拿「有哪些资产、拍摄时间、原名」，
 * 只能问「照片」App 自己。
 *
 * 口径：
 * - 用 JXA（`osascript -l JavaScript`）批量取字段：`id / filename / date / size` 各一次批量调用
 *   （id 取全 id：第一段是 UUID，整条用来回问「照片」App 要原片），
 *   2198 条实测 3 秒内回来；逐条调用会慢到分钟级；
 * - 一次取完直接拼成 JSON 回传，不让 AppleScript 逐条转字符串；
 * - 认不出 / 脚本失败（「照片」没开、自动化权限没给）返回 null，调用方回落本地文件扫描。
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** 脚本超时：整库 2000 多条实测 3 秒，给足 30 秒防卡死 */
const SCRIPT_TIMEOUT_MS = 30_000;

/**
 * 一条资产元数据。
 *
 * `id` 是「照片」App 自己认的全 id（`UUID/L0/001`），导出原片时按它定位资产；
 * `uuid` 只是第一段，用来与图库文件名对上。
 */
export type PhotosAssetMetadata = {
  /** 资产全 id（导出时按它定位） */
  id: string;
  /** 资产 UUID（与图库文件名前缀一致） */
  uuid: string;
  /** 原始文件名（含扩展名，视频是 `.MOV` 这类） */
  name: string;
  /** 拍摄时间（毫秒时间戳） */
  takenMs: number;
  /** 资产体积（字节） */
  size: number;
};

/**
 * JXA 脚本：批量读四个字段后拼 JSON。
 * `id` 形如 `UUID/L0/001`，取第一段当图库文件名前缀。
 */
const METADATA_SCRIPT = `
function run() {
  const photos = Application('Photos');
  const items = photos.mediaItems;
  const ids = items.id();
  const names = items.filename();
  const dates = items.date();
  const sizes = items.size();

  const rows = [];

  for (let index = 0; index < ids.length; index += 1) {
    const id = String(ids[index]);
    const date = dates[index];
    const takenMs = date ? date.getTime() : 0;

    rows.push([
      id.split('/')[0],
      id,
      String(names[index] || ''),
      Number.isFinite(takenMs) ? takenMs : 0,
      Number(sizes[index]) || 0,
    ]);
  }

  return JSON.stringify(rows);
}
`;

/** 一条原始行是不是像样的资产：UUID 与文件名都得有 */
const isRow = (row: unknown): row is [string, string, string, number, number] =>
  Array.isArray(row) &&
  row.length === 5 &&
  typeof row[0] === 'string' &&
  row[0] !== '' &&
  typeof row[1] === 'string' &&
  row[1] !== '' &&
  typeof row[2] === 'string' &&
  row[2] !== '' &&
  typeof row[3] === 'number' &&
  Number.isFinite(row[3]) &&
  typeof row[4] === 'number';

/** 解析脚本输出：JSON 不对就返回 null，不把半份元数据混进清单 */
const parseRows = (stdout: string): PhotosAssetMetadata[] | null => {
  let payload: unknown = null;

  try {
    payload = JSON.parse(stdout);
  } catch {
    return null;
  }

  if (!Array.isArray(payload)) {
    return null;
  }

  return payload.filter(isRow).map(([uuid, id, name, takenMs, size]) => ({
    id,
    name,
    size,
    takenMs,
    uuid,
  }));
};

/**
 * 读「照片」图库的全部资产元数据。
 *
 * @returns 资产清单；脚本跑不起来或输出不合法时 null（调用方回落文件扫描）
 */
export const readAssetMetadata = async (): Promise<
  PhotosAssetMetadata[] | null
> => {
  try {
    const { stdout } = await execFileAsync(
      'osascript',
      ['-l', 'JavaScript', '-e', METADATA_SCRIPT],
      { timeout: SCRIPT_TIMEOUT_MS, maxBuffer: 32 * 1024 * 1024 },
    );

    return parseRows(stdout.trim());
  } catch {
    return null;
  }
};
