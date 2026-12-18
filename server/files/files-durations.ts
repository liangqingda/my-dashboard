/**
 * 视频时长：网格瓦片在体积旁边要显示一条 `1:58:20`，得先知道片子有多长。
 *
 * 三条路，按可靠程度依次回落：
 * 1. 原生 AVFoundation 助手（编译一次、批量读）：mp4 / mov / mkv 这些容器它都认，
 *    一次请求只起一个进程，十几部片子一两百毫秒；
 * 2. 助手编不出来（没装 Xcode 命令行工具）回落到 Spotlight 的 `mdls`——索引过的目录照样有值；
 * 3. 两条都读不到就记 null，瓦片只是不显示时长，不弹错也不挡列表。
 *
 * 结果按「路径 + 体积 + 修改时间」缓存在进程内存里：翻来翻去同一部片子不再重读容器头；
 * 文件被替换后键随之变化，旧值自然失效。
 */

import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';

// 显式 `.ts`：单测用 Node 原生类型剥离直接跑这一层，不经过 Vite 的 `.js → .ts` 解析

import { swiftHelper } from '../shared/swift-helper.ts';

import type { VideoFile } from './files-media.ts';
import { openVideoFile } from './files-media.ts';

const execFileAsync = promisify(execFile);

/** 助手名：缓存里的可执行文件与源码都按它起名 */
const HELPER_NAME = 'video-durations';

/** 一批时长读多久算超时：正常十几部片子一两百毫秒，卡住就整批当读不出来 */
const HELPER_TIMEOUT_MS = 20_000;

/** 单条 `mdls` 的超时：Spotlight 没索引时它也会很快回 `(null)` */
const SPOTLIGHT_TIMEOUT_MS = 5_000;

/** 回落 `mdls` 时同时跑几条：一条一个进程，不必太宽 */
const SPOTLIGHT_CONCURRENCY = 4;

/** 时长缓存上限：条目太多就丢最早放进来的那一条 */
const DURATION_CACHE_LIMIT = 4000;

/**
 * 原生助手源码：路径从 stdin 按 NUL 切开，逐条读容器头里的时长，按「序号 毫秒」逐行输出。
 * 读不出来写 -1——调用方据此当作「没有时长」，不猜、也不让整批失败。
 */
const SWIFT_SOURCE = `import AVFoundation
import Foundation

let input = FileHandle.standardInput.readDataToEndOfFile()
let paths = input.split(separator: 0).map { String(decoding: $0, as: UTF8.self) }

var millis = [Int](repeating: -1, count: paths.count)
let queue = OperationQueue()
queue.maxConcurrentOperationCount = 6

for (index, item) in paths.enumerated() {
    queue.addOperation {
        let asset = AVURLAsset(url: URL(fileURLWithPath: item))
        let semaphore = DispatchSemaphore(value: 0)
        var value = -1
        asset.loadValuesAsynchronously(forKeys: ["duration"]) {
            if asset.statusOfValue(forKey: "duration", error: nil) == .loaded {
                let milliseconds = CMTimeGetSeconds(asset.duration) * 1000
                if milliseconds.isFinite && milliseconds > 0 {
                    value = Int(milliseconds.rounded())
                }
            }
            semaphore.signal()
        }
        semaphore.wait()
        millis[index] = value
    }
}

queue.waitUntilAllOperationsAreFinished()

for (index, value) in millis.enumerated() {
    print(String(index) + "\\t" + String(value))
}
`;

/** 路径 → 秒数（读不出来为 null）；键里带体积与修改时间，文件一换就失效 */
const durationCache = new Map<string, number | null>();

/** 缓存键：路径 + 体积 + 修改时间（毫秒） */
const cacheKeyOf = (video: VideoFile): string =>
  `${video.path}\u0000${video.size}\u0000${Math.round(video.mtimeMs)}`;

/** 收一条结果；满了先丢最早进来的那条 */
const rememberDuration = (key: string, value: number | null): void => {
  if (!durationCache.has(key) && durationCache.size >= DURATION_CACHE_LIMIT) {
    const oldest = durationCache.keys().next();

    if (!oldest.done) {
      durationCache.delete(oldest.value);
    }
  }

  durationCache.set(key, value);
};

/** 读助手输出：一行一条「序号 毫秒」，按序号对回路径；认不出的行跳过 */
const parseHelperOutput = (
  stdout: string,
  paths: readonly string[],
): Map<string, number | null> => {
  const result = new Map<string, number | null>();

  for (const line of stdout.split('\n')) {
    const match = /^(\d+)\t(-?\d+)$/.exec(line.trim());

    if (!match) {
      continue;
    }

    const path = paths[Number(match[1])];
    const millis = Number(match[2]);

    if (path !== undefined) {
      result.set(path, millis > 0 ? millis / 1000 : null);
    }
  }

  return result;
};

/** 起一次助手：路径从 stdin 喂进去，等待它按序号回时长 */
const runNativeHelper = (
  binary: string,
  paths: readonly string[],
): Promise<Map<string, number | null>> =>
  new Promise((resolve, reject) => {
    const child = spawn(binary, [], { stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('读取视频时长超时'));
    }, HELPER_TIMEOUT_MS);

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk;
    });
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code) => {
      clearTimeout(timer);

      if (code === 0) {
        resolve(parseHelperOutput(stdout, paths));

        return;
      }

      reject(new Error(stderr.trim() || `原生助手退出码 ${code}`));
    });

    child.stdin.end(paths.map((path) => `${path}\u0000`).join(''));
  });

/** 一条视频走 Spotlight：`mdls` 报 `(null)` 就是没索引到，按读不出来处理 */
const spotlightDuration = async (target: string): Promise<number | null> => {
  try {
    const { stdout } = await execFileAsync(
      'mdls',
      ['-name', 'kMDItemDurationSeconds', target],
      { timeout: SPOTLIGHT_TIMEOUT_MS },
    );
    const match = /kMDItemDurationSeconds\s*=\s*([0-9.]+)/.exec(stdout);
    const seconds = match ? Number(match[1]) : Number.NaN;

    return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
  } catch {
    return null;
  }
};

/** 回落到 Spotlight：一条一个进程，按小并发轮着跑 */
const probeWithSpotlight = async (
  paths: readonly string[],
): Promise<Map<string, number | null>> => {
  const result = new Map<string, number | null>();
  let cursor = 0;

  const worker = async (): Promise<void> => {
    while (cursor < paths.length) {
      const target = paths[cursor];

      cursor += 1;

      if (target !== undefined) {
        result.set(target, await spotlightDuration(target));
      }
    }
  };

  await Promise.all(
    Array.from(
      { length: Math.min(SPOTLIGHT_CONCURRENCY, paths.length) },
      worker,
    ),
  );

  return result;
};

/** 一批路径的时长：先试原生助手，助手不可用再退回 Spotlight */
const probeBatch = async (
  paths: readonly string[],
): Promise<Map<string, number | null>> => {
  const binary = await swiftHelper(HELPER_NAME, SWIFT_SOURCE);

  if (binary !== null) {
    try {
      return await runNativeHelper(binary, paths);
    } catch {
      /* 助手跑挂了（被杀、库缺失）不当作整批失败，退回 Spotlight */
    }
  }

  return probeWithSpotlight(paths);
};

/**
 * 查询一批视频的时长。
 *
 * @param inputs 视频绝对路径（相对路径、非视频、不存在一律记 null，不抛错）
 * @returns 以入参路径为键的秒数；读不出来的值为 null
 */
export const probeVideoDurations = async (
  inputs: readonly string[],
): Promise<Record<string, number | null>> => {
  const durations: Record<string, number | null> = {};
  const pending: { input: string; key: string; video: VideoFile }[] = [];

  for (const input of new Set(inputs)) {
    let video: VideoFile;

    try {
      video = await openVideoFile(input);
    } catch {
      durations[input] = null;

      continue;
    }

    const key = cacheKeyOf(video);

    if (durationCache.has(key)) {
      durations[input] = durationCache.get(key) ?? null;

      continue;
    }

    pending.push({ input, key, video });
  }

  if (pending.length > 0) {
    const probed = await probeBatch(pending.map((item) => item.video.path));

    for (const item of pending) {
      const value = probed.get(item.video.path) ?? null;

      rememberDuration(item.key, value);
      durations[item.input] = value;
    }
  }

  return durations;
};

/** 预编译：宿主起来就在后台准备，第一次进目录时通常已经就绪 */
export const warmDurationHelper = (): void => {
  void swiftHelper(HELPER_NAME, SWIFT_SOURCE);
};
