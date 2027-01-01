/**
 * 工具命令注册表：一次性命令（装真机、跑构建之类）的登记与查找。
 *
 * 命令与路径在这里写死：可执行文件、工作目录都来自这份配置，不接受请求体传参。
 * 前端只拿 id 触发，后端按 id 查这张表起子进程——避免页面拼出配置外的命令。
 * 后续加新 app 安装或别的工具动作，往 `TOOL_REGISTRY` 里补一条即可。
 */

import path from 'node:path';

import type { ToolEntry, ToolGroupKey } from '../../src/contracts/tools.ts';
import { readBundleSize } from './app-size.ts';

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
  /** 传给可执行文件的参数（不含命令名本身） */
  args: readonly string[];
};

/**
 * 工具命令清单。
 *
 * `documents-app` 是本机 iPhone 文件管理器 App：`bin/install` 生成工程 → 签名构建 →
 * 装到真机（装完不自动启动，由人回手机点开）。签名要用登录钥匙串里的开发者私钥，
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
    description: '把 documents-app 签名构建后安装到已配对的 iPhone（装完不自动启动）',
    platform: 'darwin',
    iconPath: '/Users/lqd/projects/documents-app/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png',
    cwd: '/Users/lqd/projects/documents-app',
    command: 'bash',
    args: ['bin/install'],
    needsKeychain: true,
    appBundle: '.build/device/Build/Products/Debug-iphoneos/Documents.app',
  },
];

/** 按 id 查一条命令；查不到返回 `undefined`，由路由层回 404 */
export const findToolCommand = (id: string): ToolCommand | undefined =>
  TOOL_REGISTRY.find((item) => item.id === id);

/**
 * 注册表对外的展示清单：去掉可执行文件与工作目录，只留页面要展示的字段。
 * 图标给同源的取图地址（而非本机路径），页面直接拿去当 `img` 的 `src`；
 * 产物包体积在这一层顺手读出来，读不到给 `null`，页面隐藏体积段。
 */
export const listToolEntries = async (): Promise<ToolEntry[]> =>
  Promise.all(
    TOOL_REGISTRY.map(
      async ({ id, group, title, description, platform, iconPath, needsKeychain, appBundle, cwd }) => ({
        id,
        group,
        title,
        description,
        platform,
        iconUrl: iconPath === undefined ? null : `/api/tools/${encodeURIComponent(id)}/icon`,
        needsKeychain,
        sizeBytes:
          appBundle === undefined ? null : await readBundleSize(path.join(cwd, appBundle)),
      }),
    ),
  );
