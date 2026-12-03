/**
 * 分组命令表格的 props。
 */

import type { CliCommandGroup } from '../utils/group-commands';

/** 单个分组表格的入参：一组命令，标题取分组 label */
export type CommandGroupTableProps = {
  /** 要渲染的命令分组 */
  group: CliCommandGroup;
};
