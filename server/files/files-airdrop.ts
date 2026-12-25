/**
 * 隔空投送：把本机文件交给 macOS 的 AirDrop 面板。
 *
 * 浏览器里没有能唤起隔空投送的接口，只能由本机服务端起一段原生助手：
 * `NSSharingService.sendViaAirDrop` 收下文件 URL 后由系统画出 AirDrop 面板，
 * 用户在面板里挑附近设备，发送结果与进度都归系统——我们只负责把文件递进去。
 *
 * 助手照 `swift-helper` 的规矩编一次、缓存进 `node_modules/.cache`，
 * 服务启动时后台预热，第一次点按钮不必等编译。
 *
 * 入参两种：文件页给绝对路径；笔记页只知道「哪个记录仓库里的哪一篇」，
 * 由这里按各仓库根目录解析成绝对路径——笔记页因此不必知道仓库装在哪。
 */

import { spawn } from 'node:child_process';
import { stat } from 'node:fs/promises';
import path from 'node:path';

import type {
  AirdropSource,
  AirdropTarget,
} from '../../src/contracts/files.ts';

import { GRAMMAR_DIR, repoDirOf } from '../english/english-contract.ts';
import { NOTES_DIR } from '../english/english-notes-store.ts';
import { govJobRepoDir } from '../gov-job/gov-job-contract.ts';
import { errorCode, withCode } from '../shared/http-error.ts';
import { swiftHelper } from '../shared/swift-helper.ts';

/** 助手名：也是缓存里的文件名 */
const HELPER_NAME = 'airdrop';

/** 一次最多递几份：AirDrop 面板是给人挑设备的，塞一大串只会把面板撑满 */
const MAX_ITEMS = 20;

/** 助手起来后先等这么久：它在这段时间内退出，说明连面板都没画出来，得如实报错 */
const STARTUP_WINDOW_MS = 500;

/** 助手退出码：系统里没有可用的隔空投送服务 */
const EXIT_UNAVAILABLE = 69;

/** 记录仓库在文件系统里的根：笔记页只给仓库键与相对路径 */
const sourceDirs = (root: string): Record<AirdropSource, string> => ({
  'english-grammar': path.join(repoDirOf(root), GRAMMAR_DIR),
  'english-notes': path.join(repoDirOf(root), NOTES_DIR),
  'gov-job': govJobRepoDir(root),
  tech: process.env.TECH_REPO_DIR ?? path.resolve(root, '..', 'learn-tech'),
});

/**
 * 原生助手：收下文件路径，把系统 AirDrop 面板弹出来。
 *
 * - 用 `accessory` 策略：不占程序坞、不抢菜单栏，只借一次应用上下文画面板；
 * - 面板关掉（分享成功 / 取消 / 失败）由 delegate 收场，助手随之退出，不留后台进程；
 * - 系统里没有隔空投送服务时退出码 69，调用方据此给一句人话。
 */
const SWIFT_SOURCE = `
import AppKit

final class AirdropDelegate: NSObject, NSSharingServiceDelegate {
    func sharingService(_ sharingService: NSSharingService, didShareItems items: [Any]) {
        NSApp.terminate(nil)
    }

    func sharingService(
        _ sharingService: NSSharingService,
        didFailToShareItems items: [Any],
        error: Error
    ) {
        NSApp.terminate(nil)
    }
}

let paths = CommandLine.arguments.dropFirst()

guard !paths.isEmpty else {
    exit(64)
}

guard let service = NSSharingService(named: .sendViaAirDrop) else {
    FileHandle.standardError.write(Data("隔空投送不可用".utf8))
    exit(${EXIT_UNAVAILABLE})
}

let delegate = AirdropDelegate()
service.delegate = delegate

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
app.activate(ignoringOtherApps: true)
service.perform(withItems: paths.map { URL(fileURLWithPath: $0) })
app.run()
`;

/** 确认真实存在且是常规文件；只投文件，文件夹不在这里投（AirDrop 里的文件夹是另一套交互） */
const assertSendableFile = async (file: string): Promise<string> => {
  let info;

  try {
    info = await stat(file);
  } catch (error) {
    const code = errorCode(error) || 'ENOENT';

    throw withCode(
      code === 'ENOENT' ? `文件不存在：${file}` : `读取文件失败：${file}`,
      code,
    );
  }

  if (!info.isFile()) {
    throw withCode('只能隔空投送文件', 'EINVAL');
  }

  return file;
};

/** 绝对路径：与文件页其它接口同一口径，不收相对路径 */
const resolveAbsolute = (value: string): Promise<string> => {
  const trimmed = value.trim();

  if (!trimmed) {
    throw withCode('缺少文件路径', 'ENOENT');
  }

  if (!path.isAbsolute(trimmed)) {
    throw withCode('文件路径必须是绝对路径', 'EINVAL');
  }

  return assertSendableFile(path.resolve(trimmed));
};

/** 记录仓库里的相对路径：按仓库根解析，越界的一律不收 */
const resolveRepoFile = (
  root: string,
  source: AirdropSource,
  name: string,
): Promise<string> => {
  const base = sourceDirs(root)[source];

  if (base === undefined) {
    throw withCode('不认识的记录仓库', 'EINVAL');
  }

  const trimmed = name.trim();

  if (!trimmed || path.isAbsolute(trimmed)) {
    throw withCode('记录仓库里的路径必须是相对路径', 'EINVAL');
  }

  const file = path.resolve(base, trimmed);
  const relative = path.relative(base, file);

  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw withCode('这个文件不在记录仓库里', 'EINVAL');
  }

  return assertSendableFile(file);
};

/** 校验并解析一条投送目标为绝对路径 */
const resolveTarget = (root: string, target: AirdropTarget): Promise<string> =>
  'path' in target
    ? resolveAbsolute(target.path)
    : resolveRepoFile(root, target.source, target.name);

/** 起助手并等一小会：它立刻非 0 退出说明面板没画出来，别假装已经递过去了 */
const launch = (binary: string, files: readonly string[]): Promise<void> =>
  new Promise((resolve, reject) => {
    let settled = false;

    const settle = (error?: Error): void => {
      if (settled) {
        return;
      }

      settled = true;
      clearTimeout(timer);

      if (error === undefined) {
        resolve();
      } else {
        reject(error);
      }
    };

    const child = spawn(binary, [...files], { detached: true, stdio: 'ignore' });

    /** 撑过启动窗口还没退出：面板已经画出来了，剩下的事归用户与系统 */
    const timer = setTimeout(() => settle(), STARTUP_WINDOW_MS);

    child.once('error', (error) => {
      settle(withCode(`隔空投送助手起不来：${error.message}`, 'EIO'));
    });

    child.once('exit', (code) => {
      if (code === EXIT_UNAVAILABLE) {
        settle(
          withCode(
            '这台 Mac 现在用不了隔空投送：系统里的隔空投送被关掉了，或这台设备不支持',
            'ENOTSUP',
          ),
        );

        return;
      }

      if (code === 0) {
        settle();

        return;
      }

      settle(withCode('隔空投送面板没能打开', 'EIO'));
    });

    child.unref();
  });

/**
 * 把一批目标交给系统的隔空投送面板。
 *
 * @param root 项目根：记录仓库按它推同级目录
 * @param targets 文件页的绝对路径，或笔记页的「仓库 + 相对路径」
 * @returns 实际递进面板的文件数
 */
export const openAirDrop = async (
  root: string,
  targets: readonly AirdropTarget[],
): Promise<number> => {
  if (process.platform !== 'darwin') {
    throw withCode('隔空投送只在 macOS 上可用', 'ENOTSUP');
  }

  if (targets.length === 0) {
    throw withCode('没有要隔空投送的文件', 'EINVAL');
  }

  if (targets.length > MAX_ITEMS) {
    throw withCode(`一次最多投送 ${MAX_ITEMS} 份文件`, 'EINVAL');
  }

  const files = await Promise.all(
    targets.map((target) => resolveTarget(root, target)),
  );
  /** 同一个文件被点两次不投两遍 */
  const unique = [...new Set(files)];
  const binary = await swiftHelper(HELPER_NAME, SWIFT_SOURCE);

  if (binary === null) {
    throw withCode(
      '本机编不出隔空投送助手：需要先装 Xcode 命令行工具',
      'ENOTSUP',
    );
  }

  await launch(binary, unique);

  return unique.length;
};

/** 服务启动时后台预热：第一次点按钮不必等 Swift 现编 */
export const warmAirDrop = (): void => {
  void swiftHelper(HELPER_NAME, SWIFT_SOURCE);
};
