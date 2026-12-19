/** 列表设置按钮与弹层的入参：开合与三个偏好都归页面，这里只排字段 */

import type { StudyGroupBasis } from '../types';

/** 列表设置弹层的入参 */
export type StudySettingsProps = {
  /** 弹层是否打开 */
  opened: boolean;
  /** 开合弹层（点图标、点外面、Esc 都走它） */
  onOpenChange: (opened: boolean) => void;
  /** 是否分组展示 */
  grouped: boolean;
  /** 开合分组展示 */
  onGroupedChange: (grouped: boolean) => void;
  /** 按什么分组：分类 / 更新时间 */
  basis: StudyGroupBasis;
  /** 换分组依据 */
  onBasisChange: (basis: StudyGroupBasis) => void;
  /** 按分类分组时是否再按目录层级细分 */
  nested: boolean;
  /** 开合目录层级细分 */
  onNestedChange: (nested: boolean) => void;
};
