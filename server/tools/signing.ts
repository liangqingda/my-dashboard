/**
 * 签名前的钥匙串授权：把页面收下来的登录密码，用在原本 macOS 系统弹窗要密码的那一步。
 *
 * 为什么会有系统弹窗：签名要读登录钥匙串里的开发者私钥，而钥匙串条目的分区列表里没有
 * `apple:`，`securityd` 的 kcacl 每次都会停下来问一次密码（用户点「允许」只对当次有效）。
 * 这里先用密码解锁钥匙串，再把分区列表补成 `apple-tool:,apple:,codesign:`，之后 codesign
 * 走同一条路不再问人——页面因此可以在站内收密码，而不是被系统窗打断。
 *
 * 密码只经环境变量下发：命令行参数会出现在 `ps` 里，环境变量不会；密码也不进日志、不落盘，
 * 用完只留在这一次函数调用里。
 *
 * 补过的分区列表会留在钥匙串条目上，所以授权只值得做一次：成了一次就在仓库外记一笔标记
 * （`~/.config/my-dashboard/signing.json`，只有时间戳、没有密码），之后点安装不再问密码。
 * 标记丢了、或系统窗又冒出来，页面上的「重新授权签名」会再走一遍这条路。
 */

import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

import { isObject } from '../shared/is-object.ts';

/** 登录钥匙串：开发者私钥放在这里，解锁与改分区列表都对着它 */
const LOGIN_KEYCHAIN = path.join(homedir(), 'Library', 'Keychains', 'login.keychain-db');

/** 补进分区列表的口径：签名工具（codesign、productbuild）与 Xcode 自己的访问都放行 */
const PARTITION_LIST = 'apple-tool:,apple:,codesign:';

/** 密码与钥匙串路径的环境变量名：拼在 `sh -c` 里由 shell 展开，不把密码写进命令行 */
const PASSWORD_ENV = 'DASHBOARD_KEYCHAIN_PASSWORD';
const KEYCHAIN_ENV = 'DASHBOARD_KEYCHAIN_PATH';

/** 单步上限：条目多时 set-key-partition-list 也要一两秒，给足余量而已，正常几百毫秒就回 */
const STEP_TIMEOUT_MS = 15_000;

/** 失败原因只留尾部：够认出「密码不对」就行，不把整段输出搬进内存 */
const OUTPUT_TAIL_CHARS = 2_000;

/** 给用户看的一句话原因上限，避免把路径糊满提示 */
const FAILURE_MESSAGE_CHARS = 160;

/** 授权标记的落点：跟运行记录同一处配置目录，都不进仓库 */
const AUTH_FILE = path.join(homedir(), '.config', 'my-dashboard', 'signing.json');

/** 授权结果：成了就起进程，没成把原因回给页面就地显示 */
export type SigningAuthResult = { ok: true } | { ok: false; message: string };

/** 一步 `security` 命令的结果：退出码（超时 / 起不来为 `null`）与 stderr 尾部 */
type StepResult = {
  /** 退出码；没跑起来或被超时掐掉时为 `null` */
  code: number | null;
  /** stderr 尾部，用来挑原因 */
  output: string;
};

/**
 * 跑一步 `security` 命令。
 *
 * 命令拼在 `sh -c` 里、密码走环境变量展开：`security` 的 `-p` / `-k` 只认参数值，
 * 直接把密码塞进 `argv` 会出现在 `ps` 里，这里绕开这件事。
 */
const runStep = (script: string, password: string): Promise<StepResult> =>
  new Promise((resolve) => {
    const child = spawn('/bin/sh', ['-c', script], {
      env: { ...process.env, [KEYCHAIN_ENV]: LOGIN_KEYCHAIN, [PASSWORD_ENV]: password },
      stdio: ['ignore', 'ignore', 'pipe'],
    });

    let output = '';
    let settled = false;

    /** 收场只走一次：`error` 之后 `close` 还可能再来一条 */
    const settle = (code: number | null) => {
      if (settled) {
        return;
      }

      settled = true;
      clearTimeout(timer);
      resolve({ code, output });
    };

    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      settle(null);
    }, STEP_TIMEOUT_MS);

    child.stderr?.on('data', (chunk: Buffer) => {
      output = `${output}${chunk.toString()}`.slice(-OUTPUT_TAIL_CHARS);
    });

    child.once('error', (error) => {
      output = error.message;
      settle(null);
    });

    child.once('close', (code) => settle(code));
  });

/**
 * 从 `security` 的输出里挑一条能给用户看的原因。
 *
 * 密码错是最常见的一种（`unlock-keychain` / `set-key-partition-list` 都回同一句英文），
 * 单独翻成中文；其余按最后一行非空输出截一段，读不出内容时由调用方给的兜底文案顶上。
 */
const describeFailure = (output: string, fallback: string): string => {
  if (/passphrase you entered is not correct|password.*not correct/i.test(output)) {
    return '登录密码不对，再输一次';
  }

  const picked =
    output
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .at(-1) ?? '';

  if (picked === '') {
    return fallback;
  }

  return picked.length > FAILURE_MESSAGE_CHARS
    ? `${picked.slice(0, FAILURE_MESSAGE_CHARS)}…`
    : picked;
};

/**
 * 用登录密码把签名授权办好：解锁钥匙串 → 给签名工具补上分区列表。
 *
 * 两步都不改用户资料以外的东西：分区列表是钥匙串条目本来的授权口径，补上之后
 * codesign 不用每次问密码；重复执行结果相同，所以标记没建上时跑第二遍也无副作用。
 *
 * @param password 页面收下来的登录密码
 */
export const authorizeSigning = async (password: string): Promise<SigningAuthResult> => {
  const unlock = await runStep(
    `exec security unlock-keychain -p "$${PASSWORD_ENV}" "$${KEYCHAIN_ENV}"`,
    password,
  );

  if (unlock.code !== 0) {
    return { ok: false, message: describeFailure(unlock.output, '钥匙串没能解锁') };
  }

  const partition = await runStep(
    `exec security set-key-partition-list -S ${PARTITION_LIST} -s -k "$${PASSWORD_ENV}" "$${KEYCHAIN_ENV}"`,
    password,
  );

  if (partition.code !== 0) {
    return {
      ok: false,
      message: describeFailure(partition.output, '没给签名工具补上钥匙串授权'),
    };
  }

  return { ok: true };
};

/**
 * 之前授权过没有：读落盘标记，读不到或内容不像就当没有。
 *
 * 标记只说明「这台机器上跑过一次成功的授权」，不代表钥匙串此刻还认那套授权——
 * 换钥匙串、重装系统之后标记还在但授权已失效，所以它只用来省掉重复输密码，
 * 真出问题时走页面上的「重新授权签名」重来一次。
 */
export const hasSigningAuth = async (): Promise<boolean> => {
  try {
    const parsed: unknown = JSON.parse(await readFile(AUTH_FILE, 'utf8'));

    return isObject(parsed) && typeof parsed.authorizedAt === 'number';
  } catch {
    return false;
  }
};

/**
 * 记下「授权过了」：只写时间戳，不写密码。
 *
 * 写不进去不影响这次的安装——授权本身已经在钥匙串里生效了，只是下次还得再输一遍密码，
 * 所以在服务端留一行痕迹就够了，不把这条成功变成失败。
 */
export const rememberSigningAuth = async (): Promise<void> => {
  try {
    await mkdir(path.dirname(AUTH_FILE), { mode: 0o700, recursive: true });
    await writeFile(AUTH_FILE, JSON.stringify({ authorizedAt: Date.now() }), {
      mode: 0o600,
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);

    process.stderr.write(`[tools] 签名授权标记落盘失败：${reason}\n`);
  }
};
