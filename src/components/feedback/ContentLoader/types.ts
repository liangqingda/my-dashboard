/**
 * 内容区等待的入参：只给可访问文案，尺寸与居中由组件锁定。
 */

/** 内容区等待的入参 */
export type ContentLoaderProps = {
  /** 读到的是哪一块：给读屏用，默认「正在加载」 */
  label?: string;
  /** 落在调用方容器里的布局微调（一般不用传） */
  className?: string;
};
