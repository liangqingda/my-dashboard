/**
 * 签名前的钥匙串授权：把这台机器上的签名私钥授权一次，之后 codesign 不再要密码。
 *
 * 为什么会有系统弹窗：签名要读登录钥匙串里的开发者私钥，而钥匙串条目的分区列表里没有
 * `apple:`，`securityd` 的 kcacl 每次都会停下来问一次密码（用户点「允许」只对当次有效）。
 * 这里先用密码解锁钥匙串，再把分区列表补成 `apple-tool:,apple:,codesign:`——这一步是持久的，
 * 办过一次之后 codesign 走同一条路不再问人。
 *
 * 所以密码只需要收一次：办成之后把「为哪几个签名身份办过」记在仓库外的
 * `~/.config/my-dashboard/signing-auth.json`（目录 0700、文件 0600），页面每次点安装前问
 * `inspectSigning` 一句：授权还在、钥匙串也解锁着，就直接起进程，不再开授权窗；
 * 换了开发者证书、或者钥匙串锁上了，才重新收一次密码。
 *
 * 密码只经环境变量下发：命令行参数会出现在 `ps` 里，环境变量不会；密码也不进日志、不落盘，
 * 用完只留在这一次函数调用里。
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

/** 授权凭证的落盘位置：与运行记录同一处配置目录，不进仓库 */
const AUTH_FILE = path.join(homedir(), '.config', 'my-dashboard', 'signing-auth.json');

/** 配置目录权限：用户私有 */
const AUTH_DIR_MODE = 0o700;

/** 凭证文件权限：用户私有 */
const AUTH_FILE_MODE = 0o600;

/** 密码与钥匙串路径的环境变量名：拼在 `sh -c` 里由 shell 展开，不把密码写进命令行 */
const PASSWORD_ENV = 'DASHBOARD_KEYCHAIN_PASSWORD';
const KEYCHAIN_ENV = 'DASHBOARD_KEYCHAIN_PATH';

/** 单步上限：条目多时 set-key-partition-list 也要一两秒，给足余量而已，正常几百毫秒就回 */
const STEP_TIMEOUT_MS = 15_000;

/** 失败原因只留尾部：够认出「密码不对」就行，不把整段输出搬进内存 */
const OUTPUT_TAIL_CHARS = 2_000;

/** 给用户看的一句话原因上限，避免把路径糊满提示 */
const FAILURE_MESSAGE_CHARS = 160;

/** `find-identity` 里每条身份的第一列是 40 位 SHA-1，后面跟着证书名 */
const IDENTITY_PATTERN = /(\d+)\)\s+([0-9A-Fa-f]{40})/g;

/** 授权结果：成了就起进程，没成把原因回给页面就地显示 */
export type SigningAuthResult = { ok: true } | { ok: false; message: string };

/**
 * 现在这台机器上签名还用不用再收一次密码。
 *
 * `locked` 是钥匙串锁着（睡醒、刚登出这类），`unauthorized` 是这台机器还没为当前签名身份办过授权。
 * 页面与路由都按它决定「直接装」还是「先开授权窗」。
 */
export type SigningReadyState =
  | { ready: true }
  | { ready: false; reason: 'locked' | 'unauthorized' };

/** 一步 `security` 命令的结果：退出码（超时 / 起不来为 `null`）、stdout 与 stderr 尾部 */
type StepResult = {
  /** 退出码；没跑起来或被超时掐掉时为 `null` */
  code: number | null;
  /** stderr 尾部，用来挑失败原因 */
  output: string;
  /** stdout 尾部，用来解析结果（如 `find-identity` 的身份列表） */
  stdout: string;
};

/** 落盘的授权凭证：办过授权的签名身份，与办成的那一刻 */
type SigningAuthRecord = {
  /** 签名身份的 SHA-1（`security find-identity` 第一列） */
  identities: string[];
  /** 办成时间（epoch 毫秒），只用于排查 */
  authorizedAt: number;
};

/**
 * 跑一步 `security` 命令。
 *
 * 命令拼在 `sh -c` 里、密码走环境变量展开：`security` 的 `-p` / `-k` 只认参数值，
 * 直接把密码塞进 `argv` 会出现在 `ps` 里，这里绕开这件事。不带密码的几步（查状态、列身份）
 * 连那个环境变量都不设。
 *
 * 两路分开收：`find-identity` 把身份打在 stdout（要解析），`unlock-keychain` 这类失败信息打在 stderr。
 */
const runStep = (script: string, password?: string): Promise<StepResult> =>
  new Promise((resolve) => {
    const child = spawn('/bin/sh', ['-c', script], {
      env: {
        ...process.env,
        [KEYCHAIN_ENV]: LOGIN_KEYCHAIN,
        ...(password === undefined ? {} : { [PASSWORD_ENV]: password }),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let output = '';
    let settled = false;

    /** 收场只走一次：`error` 之后 `close` 还可能再来一条 */
    const settle = (code: number | null) => {
      if (settled) {
        return;
      }

      settled = true;
      clearTimeout(timer);
      resolve({ code, output, stdout });
    };

    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      settle(null);
    }, STEP_TIMEOUT_MS);

    child.stdout?.on('data', (chunk: Buffer) => {
      stdout = `${stdout}${chunk.toString()}`.slice(-OUTPUT_TAIL_CHARS);
    });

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

/** 这台机器上能用来签名的身份（`find-identity -v -p codesigning` 打的那几行，走 stdout） */
const listSigningIdentities = async (): Promise<string[]> => {
  const step = await runStep('exec security find-identity -v -p codesigning');

  if (step.code !== 0) {
    return [];
  }

  return [...step.stdout.matchAll(IDENTITY_PATTERN)].map((match) => match[2] ?? '');
};

/**
 * 登录钥匙串是不是解锁着。
 *
 * 锁着时 `show-keychain-info` 读不到设置、回非 0（实测 128）；解锁着才回 0 并打出锁定时限。
 * 锁着就说明这一步之后 codesign 会停下来弹系统窗，得先拿密码解开。
 */
const isKeychainUnlocked = async (): Promise<boolean> => {
  const step = await runStep(`exec security show-keychain-info "$${KEYCHAIN_ENV}"`);

  return step.code === 0;
};

/** 读授权凭证：没办过、文件坏了、字段不对都当「没办过」 */
const readAuthRecord = async (): Promise<SigningAuthRecord | null> => {
  let raw: string;

  try {
    raw = await readFile(AUTH_FILE, 'utf8');
  } catch {
    return null;
  }

  let payload: unknown;

  try {
    payload = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isObject(payload) || !Array.isArray(payload.identities)) {
    return null;
  }

  const identities = payload.identities.filter(
    (item): item is string => typeof item === 'string',
  );

  if (identities.length === 0) {
    return null;
  }

  return {
    identities,
    authorizedAt: typeof payload.authorizedAt === 'number' ? payload.authorizedAt : 0,
  };
};

/** 写授权凭证：落盘失败只留一行痕迹，不影响这次安装（下一次会再收一次密码而已） */
const writeAuthRecord = async (identities: string[]): Promise<void> => {
  const record: SigningAuthRecord = { identities, authorizedAt: Date.now() };

  try {
    await mkdir(path.dirname(AUTH_FILE), { mode: AUTH_DIR_MODE, recursive: true });
    await writeFile(AUTH_FILE, JSON.stringify(record), { mode: AUTH_FILE_MODE });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);

    process.stderr.write(`[tools] 授权凭证落盘失败：${reason}\n`);
  }
};

/**
 * 现在这台机器上签名还用不用再收一次密码。
 *
 * 三条一起才算办好：钥匙串解锁着、办过授权、当时那几个签名身份现在都还在——
 * 换了开发者证书（多出一个没办过的身份）就重收一次，宁可多问一次也别让 codesign 弹系统窗。
 */
export const inspectSigning = async (): Promise<SigningReadyState> => {
  if (!(await isKeychainUnlocked())) {
    return { ready: false, reason: 'locked' };
  }

  const [record, identities] = await Promise.all([readAuthRecord(), listSigningIdentities()]);

  if (identities.length === 0 || record === null) {
    return { ready: false, reason: 'unauthorized' };
  }

  const covered = identities.every((identity) => record.identities.includes(identity));

  return covered ? { ready: true } : { ready: false, reason: 'unauthorized' };
};

/**
 * 用登录密码把签名授权办好：解锁钥匙串 → 给签名工具补上分区列表 → 记下办到哪几个身份。
 *
 * 两步都不改用户资料以外的东西：分区列表是钥匙串条目本来的授权口径，补上之后
 * codesign 不用每次问密码；重复执行结果相同，所以授权失效后再跑一遍也无副作用。
 *
 * @param password 页面收下来的登录密码
 */
export const authorizeSigning = async (password: string): Promise<SigningAuthResult> => {
  const unlock = await runStep(
    `exec security unlock-keychain -p "$${PASSWORD_ENV}" "$${KEYCHAIN_ENV}"`,
    password,
  );

  if (unlock.code !== 0) {
    return {
      ok: false,
      message: describeFailure(unlock.output || unlock.stdout, '钥匙串没能解锁'),
    };
  }

  const partition = await runStep(
    `exec security set-key-partition-list -S ${PARTITION_LIST} -s -k "$${PASSWORD_ENV}" "$${KEYCHAIN_ENV}"`,
    password,
  );

  if (partition.code !== 0) {
    return {
      ok: false,
      message: describeFailure(
        partition.output || partition.stdout,
        '没给签名工具补上钥匙串授权',
      ),
    };
  }

  /* 记下这一次认到的身份：以后按它判「授权还在不在」；一个都没认到就不写，宁可下次再问 */
  const identities = await listSigningIdentities();

  if (identities.length > 0) {
    await writeAuthRecord(identities);
  }

  return { ok: true };
};
