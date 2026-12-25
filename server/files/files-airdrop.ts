/**
 * 隔空投送：把本机文件交给 macOS 的 AirDrop 面板。
 *
 * 浏览器里没有能唤起隔空投送的接口，只能由本机服务起一段原生助手：
 * `NSSharingService.sendViaAirDrop` 收下文件 URL 后由系统画出 AirDrop 面板，
 * 用户在面板里挑附近设备，发送结果与进度都归系统——我们只负责把文件递进去。
 *
 * 助手**常驻**：服务启动时编好并起一个，之后每次点按钮只往它的 stdin 写一行路径。
 * 现起现画要等 AppKit 冷启动（约两秒，面板才迟迟出来），常驻之后这一步只剩把面板摆到前台。
 * 助手回一行 JSON 作为回执：`ready` 起来了、`shown` 面板已经打开、`unsupported` 系统没有隔空投送。
 *
 * 入参两种：文件页给绝对路径；笔记页只知道「哪个记录仓库里的哪一篇」，
 * 由这里按各仓库根目录解析成绝对路径——笔记页因此不必知道仓库装在哪。
 */

import { spawn } from 'node:child_process';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import readline from 'node:readline';

import type {
  AirdropSource,
  AirdropTarget,
} from '../../src/contracts/files.ts';

import { repoDirOf } from '../english/english-contract.ts';
import { NOTES_DIR } from '../english/english-notes-store.ts';
import { govJobRepoDir } from '../gov-job/gov-job-contract.ts';
import { errorCode, withCode } from '../shared/http-error.ts';
import { swiftHelper } from '../shared/swift-helper.ts';

/** 助手名：也是缓存里的文件名 */
const HELPER_NAME = 'airdrop';

/** 一次最多递几份：AirDrop 面板是给人挑设备的，塞一大串只会把面板撑满 */
const MAX_ITEMS = 20;

/** 助手从起进程到回 `ready` 的等待上限：超时按「起不来」处理，杀掉重起 */
const READY_TIMEOUT_MS = 10_000;

/** 写完路径到面板回 `shown` 的上限：正常是几十毫秒，超过这个数说明助手卡住了 */
const PANEL_TIMEOUT_MS = 4_000;

/** 助手退出码：系统里没有可用的隔空投送服务 */
const EXIT_UNAVAILABLE = 69;

/**
 * 记录仓库在文件系统里的根：笔记页只给仓库键与相对路径。
 *
 * 语法篇的路径自带 `grammar/` 前缀（学习索引的 `path` 是仓库相对路径），
 * 所以这一项也落在仓库根上——按 `grammar/` 目录拼会接成 `grammar/grammar/…`。
 */
const sourceDirs = (root: string): Record<AirdropSource, string> => ({
  'english-grammar': repoDirOf(root),
  'english-notes': path.join(repoDirOf(root), NOTES_DIR),
  'gov-job': govJobRepoDir(root),
  tech: process.env.TECH_REPO_DIR ?? path.resolve(root, '..', 'learn-tech'),
});

/**
 * 原生助手：常驻跑着，收一行 JSON（`{ "paths": [...] }`）就把系统 AirDrop 面板摆出来。
 *
 * - 用 `accessory` 策略：不占程序坞、不抢菜单栏，只借一次应用上下文画面板；
 * - 起来时不激活、不抢焦点（服务启动就预热，别把用户正在看的窗口顶掉），
 *   真要画面板前才 `activate`；
 * - 面板关掉（分享成功 / 取消 / 失败）只把「忙」放下，进程留着等下一次；
 * - 系统里没有隔空投送服务时回 `unsupported` 并以 69 退出，调用方据此给一句人话；
 * - stdin 关掉（服务退出）即收工；再加一道看门狗盯着父进程，服务被强杀也不会留下孤儿；
 * - 系统面板只摆一份缩略图、不写文件名（那是系统画的），文件名只能由前端写进提示里。
 */
const SWIFT_SOURCE = `
import AppKit
import Foundation

final class AirdropDelegate: NSObject, NSSharingServiceDelegate {
    var onFinish: (() -> Void)?

    func sharingService(_ sharingService: NSSharingService, didShareItems items: [Any]) {
        onFinish?()
    }

    func sharingService(
        _ sharingService: NSSharingService,
        didFailToShareItems items: [Any],
        error: Error
    ) {
        onFinish?()
    }
}

func emit(_ object: [String: Any]) {
    guard let data = try? JSONSerialization.data(withJSONObject: object),
          let text = String(data: data, encoding: .utf8) else { return }
    FileHandle.standardOutput.write(Data((text + "\\n").utf8))
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)

guard NSSharingService(named: .sendViaAirDrop) != nil else {
    emit(["event": "unsupported"])
    FileHandle.standardError.write(Data("隔空投送不可用".utf8))
    exit(${EXIT_UNAVAILABLE})
}

var busy = false
var activeService: NSSharingService?
var activeDelegate: AirdropDelegate?

func handle(paths: [String]) {
    guard !paths.isEmpty else { return }

    /* 上一次面板还开着：同一时刻只摆一批，调用方据此提示「先处理完这一次」 */
    guard !busy else {
        emit(["event": "busy"])
        return
    }

    guard let service = NSSharingService(named: .sendViaAirDrop) else {
        emit(["event": "unsupported"])
        return
    }

    let delegate = AirdropDelegate()
    busy = true
    delegate.onFinish = { busy = false }
    service.delegate = delegate
    activeService = service
    activeDelegate = delegate

    /* 只在这一刻把我们的（无窗口）应用摆到前台，面板才落在最前面 */
    NSApp.activate(ignoringOtherApps: true)
    service.perform(withItems: paths.map { URL(fileURLWithPath: $0) })
    emit(["event": "shown", "count": paths.count])
}

var buffer = Data()
let input = DispatchSource.makeReadSource(
    fileDescriptor: FileHandle.standardInput.fileDescriptor,
    queue: .main
)

input.setEventHandler {
    let chunk = FileHandle.standardInput.availableData

    /* stdin 关掉：服务那边已经退出，跟着收工 */
    if chunk.isEmpty {
        input.cancel()
        exit(0)
    }

    buffer.append(chunk)

    while let breakIndex = buffer.firstIndex(of: 10) {
        let lineData = buffer[buffer.startIndex..<breakIndex]
        buffer.removeSubrange(buffer.startIndex...breakIndex)

        if let any = try? JSONSerialization.jsonObject(with: lineData),
           let object = any as? [String: Any],
           let paths = object["paths"] as? [String] {
            handle(paths: paths)
        }
    }
}

input.resume()

/* 看门狗：服务被 SIGKILL 之类强杀时 stdin 不一定马上收口，父进程变了就自己收工 */
let parentPid = getppid()
Timer.scheduledTimer(withTimeInterval: 2.0, repeats: true) { _ in
    if getppid() != parentPid {
        exit(0)
    }
}

emit(["event": "ready"])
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

/** 助手回执：`ready` / `shown` / `busy` / `unsupported`，其余形状一律忽略 */
type HelperEvent = {
  event: string;
  count?: number;
};

const parseEvent = (line: string): HelperEvent | null => {
  try {
    const value: unknown = JSON.parse(line);

    if (typeof value !== 'object' || value === null) {
      return null;
    }

    const { event } = value as { event?: unknown };

    return typeof event === 'string' ? { event } : null;
  } catch {
    return null;
  }
};

/** 助手一行的回执等一个人：一批只有一个结局 */
type Waiter = {
  resolve: () => void;
  reject: (error: Error) => void;
};

/** 一个常驻助手进程：`waiting` 是当前在等面板打开的那一方 */
type Helper = {
  child: ChildProcessWithoutNullStreams;
  ready: boolean;
  waiting: Waiter | null;
};

/** 系统里没有隔空投送服务 / 这台设备不支持 */
const unsupportedError = (): Error =>
  withCode(
    '这台 Mac 现在用不了隔空投送：系统里的隔空投送被关掉了，或这台设备不支持',
    'ENOTSUP',
  );

/** 当前助手；没有（还没起、或已经退出）就是 null */
let helper: Helper | null = null;

/** 一次只递一批：面板同一时刻只该有一批文件，两次点击排队而不是各摆一个面板 */
let serial: Promise<unknown> = Promise.resolve();

/** 把任务排进队列，前一个失败不影响后一个 */
const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
  const next = serial.then(task, task);

  serial = next.then(
    () => undefined,
    () => undefined,
  );

  return next;
};

/**
 * 起一个助手并等它回 `ready`。
 *
 * 起来前的失败（编译不出来、进程起不来、系统没有隔空投送）直接拒；
 * 起来之后就只挂在 `helper` 上，后续请求走 `stdin` 递路径。
 */
const spawnHelper = (binary: string): Promise<Helper> =>
  new Promise((resolve, reject) => {
    const child = spawn(binary, [], { stdio: ['pipe', 'pipe', 'pipe'] });
    const state: Helper = { child, ready: false, waiting: null };
    let settled = false;

    /** 放弃这个助手：杀掉进程并把原因交给上面（只有起得来之前会用到） */
    const fail = (error: Error): void => {
      settled = true;
      clearTimeout(timer);
      state.ready = false;
      child.kill();
      reject(error);
    };

    const timer = setTimeout(() => {
      settled = true;
      fail(withCode('隔空投送助手没有起来', 'EIO'));
    }, READY_TIMEOUT_MS);

    readline.createInterface({ input: child.stdout }).on('line', (line) => {
      const event = parseEvent(line);

      if (event === null) {
        return;
      }

      if (!settled) {
        if (event.event === 'ready') {
          settled = true;
          clearTimeout(timer);
          state.ready = true;
          helper = state;
          resolve(state);

          return;
        }

        settled = true;
        fail(
          event.event === 'unsupported'
            ? unsupportedError()
            : withCode('隔空投送助手没有起来', 'EIO'),
        );

        return;
      }

      const waiting = state.waiting;
      state.waiting = null;

      if (waiting === null) {
        return;
      }

      if (event.event === 'shown') {
        waiting.resolve();
      } else if (event.event === 'busy') {
        waiting.reject(
          withCode('隔空投送面板还开着，先处理完这一次再点', 'EBUSY'),
        );
      } else if (event.event === 'unsupported') {
        waiting.reject(unsupportedError());
      } else {
        waiting.reject(withCode('隔空投送面板没能打开', 'EIO'));
      }
    });

    /** 助手自己写错误说明；只用于排查，不往界面上抛 */
    child.stderr.resume();

    /** stdin 断开不算错：真正的结局由 `exit` 统一收 */
    child.stdin.on('error', () => undefined);

    child.once('error', (error) => {
      fail(withCode(`隔空投送助手起不来：${error.message}`, 'EIO'));
    });

    child.once('exit', (code) => {
      state.ready = false;

      if (helper === state) {
        helper = null;
      }

      const waiting = state.waiting;
      state.waiting = null;
      const error =
        code === EXIT_UNAVAILABLE
          ? unsupportedError()
          : withCode('隔空投送助手退出了', 'EIO');

      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(error);

        return;
      }

      waiting?.reject(error);
    });
  });

/** 拿现成助手；没有就编（编过则跳过）再起一个 */
const ensureHelper = async (): Promise<Helper> => {
  if (helper !== null && helper.ready) {
    return helper;
  }

  const binary = await swiftHelper(HELPER_NAME, SWIFT_SOURCE);

  if (binary === null) {
    throw withCode(
      '本机编不出隔空投送助手：需要先装 Xcode 命令行工具',
      'ENOTSUP',
    );
  }

  return spawnHelper(binary);
};

/**
 * 把一批绝对路径递给常驻助手，等它把面板摆出来。
 *
 * 回 `shown` 即算递过去了：面板里的收发由用户与系统继续，这里不等结果。
 */
const present = (state: Helper, files: readonly string[]): Promise<void> =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      state.waiting = null;
      /* 面板没回话：助手可能卡在别处，杀掉让下一次重新起一个干净的 */
      state.child.kill();
      reject(withCode('隔空投送面板没有响应', 'ETIMEDOUT'));
    }, PANEL_TIMEOUT_MS);

    state.waiting = {
      reject: (error) => {
        clearTimeout(timer);
        reject(error);
      },
      resolve: () => {
        clearTimeout(timer);
        resolve();
      },
    };

    state.child.stdin.write(`${JSON.stringify({ paths: files })}\n`, (error) => {
      if (error === null || error === undefined) {
        return;
      }

      state.waiting = null;
      clearTimeout(timer);
      reject(withCode('递给隔空投送助手失败', 'EIO'));
    });
  });

/** 服务退出时带走助手，不把它留在后台 */
process.once('exit', () => {
  helper?.child.kill();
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

  await enqueue(async () => {
    const state = await ensureHelper();

    await present(state, unique);
  });

  return unique.length;
};

/**
 * 服务启动时后台预热：编好助手并把它常驻起来。
 *
 * 面板能不能马上出来全看这一步——真到点按钮时才起进程，用户要多等两秒。
 */
export const warmAirDrop = (): void => {
  if (process.platform !== 'darwin') {
    return;
  }

  void enqueue(async () => {
    await ensureHelper();
  }).catch(() => undefined);
};
