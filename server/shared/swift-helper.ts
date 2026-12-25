/**
 * 原生 Swift 小助手：把一段源码编译进项目缓存，之后每次调用都起现成的可执行文件。
 *
 * 目录选择框、桌面墙纸、视频时长都要起一小段原生代码——用 `swift` 现跑脚本每次都要
 * 编译几秒，所以统一在这里落地：源码写进 `node_modules/.cache`（不进版本库、不污染项目根），
 * 编一次、按「源码没变且二进制比源码新」复用，同一个进程里并发调用共用一份编译 Promise。
 *
 * 只在 macOS 上尝试；`swiftc` 不可用（没装 Xcode 命令行工具）或编译失败一律返回 null，
 * 由调用方决定怎么回落——这里不抛错、也不替业务选兜底方案。
 */

import { execFile } from 'node:child_process';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/** 缓存目录：与缩略图那类临时产物分开，放项目自己的缓存目录下 */
const CACHE_DIR = path.join(
  process.cwd(),
  'node_modules',
  '.cache',
  'my-dashboard-files',
);

/** 编译超时：`swiftc -O` 起一次几秒，给到一分钟 */
const BUILD_TIMEOUT_MS = 60_000;

/** 每个助手一份编译任务：并发调用共用同一份；编不出来不记死，下次调用再试 */
const buildTasks = new Map<string, Promise<string | null>>();

/** 可执行文件路径：名字由调用方给，一个名字一个助手 */
const binaryPath = (name: string): string => path.join(CACHE_DIR, name);

/** 源码路径：与可执行文件同名，只多一个 `.swift` */
const sourcePath = (name: string): string => path.join(CACHE_DIR, `${name}.swift`);

/** 读缓存状态：源码没变、二进制比源码新就直接用 */
const readReadyBinary = async (name: string): Promise<string | null> => {
  try {
    const [binaryInfo, sourceInfo] = await Promise.all([
      stat(binaryPath(name)),
      stat(sourcePath(name)),
    ]);

    return binaryInfo.mtimeMs >= sourceInfo.mtimeMs ? binaryPath(name) : null;
  } catch {
    return null;
  }
};

/** 把源码写进缓存；内容没变就不重复写，避免无谓改动二进制时间戳 */
const writeSource = async (name: string, source: string): Promise<void> => {
  const target = sourcePath(name);

  try {
    const current = await readFile(target, 'utf8');

    if (current === source) {
      return;
    }
  } catch {
    /* 没有旧源码就照常写 */
  }

  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(target, source, 'utf8');
};

/** 编译助手；只在 macOS 上尝试，编译器缺失或失败返回 null */
const build = async (name: string, source: string): Promise<string | null> => {
  if (process.platform !== 'darwin') {
    return null;
  }

  /*
   * 先落源码再判缓存：只按「二进制比源码新」复用，源码一改就重编。
   * 顺序反过来会永远命中旧二进制——新源码还没写进去，旧源码自然比二进制老。
   */
  await writeSource(name, source);

  const ready = await readReadyBinary(name);

  if (ready !== null) {
    return ready;
  }

  try {
    await execFileAsync(
      'swiftc',
      ['-O', sourcePath(name), '-o', binaryPath(name)],
      { timeout: BUILD_TIMEOUT_MS },
    );

    return binaryPath(name);
  } catch {
    return null;
  }
};

/**
 * 取一个原生助手，没编过就现编。
 *
 * @param name 助手名（也是缓存里的文件名，不带扩展名）
 * @param source Swift 源码
 * @returns 可执行文件绝对路径；编不出来为 null
 */
export const swiftHelper = (
  name: string,
  source: string,
): Promise<string | null> => {
  let task = buildTasks.get(name);

  if (task === undefined) {
    task = build(name, source).then((binary) => {
      /** 编不出来不记死：用户装好 Xcode 命令行工具后，下一次调用还能再试一次 */
      if (binary === null) {
        buildTasks.delete(name);
      }

      return binary;
    });
    buildTasks.set(name, task);
  }

  return task;
};
