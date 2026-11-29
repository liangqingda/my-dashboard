/**
 * 全站焦点环的输入口径：样式侧读 `<html data-input-modality>`，只有键盘操作后才画环。
 *
 * `:focus-visible` 本身挡不住两种「鼠标点过却亮环」：macOS 开了全键盘控制时按钮点一下就聚焦；
 * 弹窗关掉后把焦点归还给触发按钮，浏览器也可能按键盘焦点算。结果是一颗刚点过的按钮
 * 留着一圈主色描边，看起来像「当前选中」。这里只负责写口径，指针 / 按键的监听挂在外壳
 * （`BasicLayout`，键位归属见结构检查），免得业务层各自补一份。
 */

/** 写在根元素上的属性名，样式侧据此判当前输入方式 */
const INPUT_MODALITY_ATTRIBUTE = 'data-input-modality';

/** 记一次最近的输入方式：指针下不画环，键盘下恢复 */
export const setInputModality = (value: 'keyboard' | 'pointer'): void => {
  document.documentElement.setAttribute(INPUT_MODALITY_ATTRIBUTE, value);
};
