/**
 * 工具命令注册表：一次性命令（装真机、跑构建之类）的登记与查找。
 *
 * 命令与路径在这里写死：可执行文件、工作目录都来自这份配置，不接受请求体传参。
 * 前端只拿 id 触发，后端按 id 查这张表起子进程——避免页面拼出配置外的命令。
 * 后续加新 app 安装或别的工具动作，往 `TOOL_REGISTRY` 里补一条即可。
 */

import type { ToolEntry, ToolGroupKey } from '../../src/contracts/tools.ts';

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
  /** 子进程工作目录：命令里的相对路径、脚本自身的 cd 都落到这一层 */
  cwd: string;
  /** 可执行文件（按 PATH 解析，如 `bash`） */
  command: string;
  /** 传给可执行文件的参数（不含命令名本身） */
  args: readonly string[];
};

/**
 * 工具命令清单。
 *
 * `documents-app` 是本机 iPhone 文件管理器 App：`bin/install` 生成工程 → 签名构建 →
 * 装到真机并启动。签名要用登录钥匙串里的开发者私钥，所以这条命令在受限环境下可能报
 * `errSecInternalComponent`；结果由回包带回，页面如实展示。
 */
const TOOL_REGISTRY: readonly ToolCommand[] = [
  {
    id: 'documents-install',
    group: 'install',
    title: 'Documents',
    description: '把 documents-app 签名构建后安装到已配对的 iPhone，并启动',
    platform: 'darwin',
    cwd: '/Users/lqd/projects/documents-app',
    command: 'bash',
    args: ['bin/install'],
  },
];

/** 按 id 查一条命令；查不到返回 `undefined`，由路由层回 404 */
export const findToolCommand = (id: string): ToolCommand | undefined =>
  TOOL_REGISTRY.find((item) => item.id === id);

/** 注册表对外的展示清单：去掉可执行文件与工作目录，只留页面要展示的字段 */
export const listToolEntries = (): ToolEntry[] =>
  TOOL_REGISTRY.map(({ id, group, title, description, platform }) => ({
    id,
    group,
    title,
    description,
    platform,
  }));
