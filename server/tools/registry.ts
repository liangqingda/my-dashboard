/**
 * 工具命令注册表：一次性命令（装真机、跑构建之类）的登记与查找。
 *
 * 命令与路径在这里写死：可执行文件、工作目录都来自这份配置，不接受请求体传参。
 * 前端只拿 id 触发，后端按 id 查这张表起子进程——避免页面拼出配置外的命令。
 * 唯一让请求体选的是一段的目标（`targets` 里的 id），参数照样从表里取。
 * 后续加新 app 安装或别的工具动作，往 `TOOL_REGISTRY` 里补一条即可。
 */

import path from 'node:path';

import type { ToolEntry, ToolGroupKey, ToolTarget } from '../../src/contracts/tools.ts';
import { readBundleSize } from './app-size.ts';

/** 一条命令的一段：参数与顶层的 `args` 同口径，只是换成装到这一段要用的那一份 */
type ToolTargetCommand = ToolTarget & {
  /** 这一段要传给可执行文件的参数 */
  args: readonly string[];
};

/** 一条命令的内部登记项：比页面展示项多持有可执行文件与工作目录 */
export type ToolCommand = {
  /** 稳定标识，触发命令与前后端匹配都用它 */
  id: string;
  /** 分组：归到哪一类工具 */
  group: ToolGroupKey;
  /** 条目标题 */
  title: string;
  /** 一句话说明：命令做什么、目标是什么 */
  description: string;
  /** 触发条件：只有 macOS 才渲染可执行入口 */
  platform: 'darwin' | 'any';
  /** 卡片上放大图标：指向被操作 App 的 1024 PNG，缺省则页面用分组图标兜底 */
  iconPath?: string;
  /**
   * 起进程前要不要先拿登录钥匙串密码：签名类命令为 `true`。
   * 前端据此在点安装时先开授权窗，后端据此在触发时先授权再起进程。
   */
  needsKeychain: boolean;
  /** 子进程工作目录：命令里的相对路径、脚本自身的 cd 都落到这一层 */
  cwd: string;
  /** 构建产物包目录（相对 cwd）：卡片上展示它的体积；缺省或还没构建过就不显示体积 */
  appBundle?: string;
  /** 可执行文件（按 PATH 解析，如 `bash`） */
  command: string;
  /** 传给可执行文件的参数（不含命令名本身）：没选段（或没有段）时就跑这一份 */
  args: readonly string[];
  /**
   * 可选段（装到哪一段）：给了它，页面就照它画分段控件、触发时回传选中的 `id`，
   * 起进程换成那一段的 `args`；没给就照上面的 `args` 直接跑。
   */
  targets?: readonly ToolTargetCommand[];
};

/**
 * 工具命令清单。
 *
 * `documents-app` 是本机文件管理器 App：`bin/install` 生成工程 → 签名构建 → 装到目标。
 * 目标按段给：`--iphone` / `--ipad` 挑对应的物理设备，`--mac` 把 macOS 版换到 /Applications；
 * 装完都不自动启动，由人自己点开。签名要用登录钥匙串里的开发者私钥，
 * 所以这条命令标了 `needsKeychain`：
 * 页面先把密码收在站内，后端用 `signing.ts` 解锁钥匙串并把 codesign 补进分区列表，
 * 免得 codesign 每次都让 macOS 弹窗要密码。
 *
 * `iconPath` 直接指 App 仓库里的 1024 底图：图标跟着 App 走，这里不另存副本。
 */
const TOOL_REGISTRY: readonly ToolCommand[] = [
  {
    id: 'documents-install',
    group: 'install',
    title: 'Documents App',
    description: '签名构建 documents-app 后装到 iPhone、iPad 或本机',
    platform: 'darwin',
    iconPath: '/Users/lqd/projects/documents-app/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png',
    cwd: '/Users/lqd/projects/documents-app',
    command: 'bash',
    /* 不点段时（终端那套）按「唯一一台可用真机」跑 */
    args: ['bin/install'],
    targets: [
      { args: ['bin/install', '--iphone'], id: 'ios', label: 'iOS' },
      { args: ['bin/install', '--ipad'], id: 'ipados', label: 'iPadOS' },
      { args: ['bin/install', '--mac'], id: 'macos', label: 'macOS' },
    ],
    needsKeychain: true,
    appBundle: '.build/device/Build/Products/Debug-iphoneos/Documents.app',
  },
];

/** 按 id 查一条命令；查不到返回 `undefined`，由路由层回 404 */
export const findToolCommand = (id: string): ToolCommand | undefined =>
  TOOL_REGISTRY.find((item) => item.id === id);

/**
 * 把请求里点的段翻成这条命令的参数。
 *
 * 请求体只带段 id：认得的才是注册表这几档，认不出返回 `null`（路由层回 400）；
 * 没点段按第一段跑，让「省略这个字段」也有一条确定的路。
 */
export const resolveToolArgs = (
  tool: ToolCommand,
  target: string | undefined,
): readonly string[] | null => {
  const { targets } = tool;

  if (targets === undefined || targets.length === 0) {
    return tool.args;
  }

  const picked = target === undefined ? targets[0] : targets.find((item) => item.id === target);

  return picked === undefined ? null : picked.args;
};

/**
 * 注册表对外的展示清单：去掉可执行文件与工作目录，只留页面要展示的字段。
 * 图标给同源的取图地址（而非本机路径），页面直接拿去当 `img` 的 `src`；
 * 产物包体积在这一层顺手读出来，读不到给 `null`，页面隐藏体积段。
 *
 * @param keychainReady 这台机器上的签名授权是不是已经办好（路由层查一次传进来）：
 *   不需要签名的命令恒为「办好了」，页面据此决定点安装时要不要先收密码
 */
export const listToolEntries = async (keychainReady: boolean): Promise<ToolEntry[]> =>
  Promise.all(
    TOOL_REGISTRY.map(
      async ({
        id,
        group,
        title,
        description,
        platform,
        iconPath,
        needsKeychain,
        appBundle,
        cwd,
        targets,
      }) => ({
        id,
        group,
        title,
        description,
        platform,
        iconUrl: iconPath === undefined ? null : `/api/tools/${encodeURIComponent(id)}/icon`,
        needsKeychain,
        /* 不签名的命令没有这一步，恒为「已办好」；签名的照路由层查到的状态给 */
        keychainReady: needsKeychain ? keychainReady : true,
        /* 段只把 id 与文案给页面：参数留在注册表 */
        targets: (targets ?? []).map(({ id: targetId, label }) => ({ id: targetId, label })),
        sizeBytes:
          appBundle === undefined ? null : await readBundleSize(path.join(cwd, appBundle)),
      }),
    ),
  );
