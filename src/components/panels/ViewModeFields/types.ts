/**
 * 视图形态设置两行的入参：当前形态、可切档位与回调。
 * 「分组展示」不传就没有这一行；笔记四页都传，网格下组件自动收起。
 */

/** 一个可选形态：按钮文案与形态值 */
export type ViewModeOption<View extends string> = {
  label: string;
  value: View;
};

/** 视图形态设置的入参 */
export type ViewModeFieldsProps<View extends string> = {
  /** 当前形态 */
  view: View;
  /** 可切的形态：数组顺序即按钮顺序，默认档由页面定为第一项 */
  viewOptions: ViewModeOption<View>[];
  /** 切形态 */
  onViewChange: (view: View) => void;
  /** 分组展示：不传就没有这一行；网格视图下自动收起（文件夹本身就是分类） */
  grouped?: {
    value: boolean;
    onChange: (grouped: boolean) => void;
  };
};
