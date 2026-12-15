import type { DbObjectKind } from '@/contracts/databases';

export type * from '@/contracts/databases';

/** 当前选中的对象 */
export type DbTarget = {
  /** 库 */
  database: string;
  /** schema */
  schema: string;
  /** 名称 */
  name: string;
  /** 类型档 */
  kind: DbObjectKind;
};

/** 右侧视图：数据 / 结构 / SQL / 会话 / 运维 */
export type DbTab = 'data' | 'structure' | 'sql' | 'sessions' | 'maintenance';
