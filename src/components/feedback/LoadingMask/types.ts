/**
 * 加载遮罩的入参：只接「显不显示」，遮罩材料、层级与转圈由组件锁定。
 */

/** 加载遮罩的入参 */
export type LoadingMaskProps = {
  /** 盖在内容区上；不传即显示 */
  visible?: boolean;
};
