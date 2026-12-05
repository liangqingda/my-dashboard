/**
 * 标题目录 sidebar 的收起约束：窄屏断点与存储字段名。
 *
 * 列宽不再可拖，常规 / 全屏两档默认宽度与收起后的图标轨宽度直接写在 `index.scss`
 * （184 / 232 → 48，与主导航窄轨同档）；
 * 收起状态和全屏一样记在 localStorage（这一层预览的命名空间对象里），换篇、关掉重开、
 * 刷新页面后都保持；主预览与两种子预览各记一份。
 */

/**
 * 窄屏断点（px）：目录挪到正文上方成一条横带，收起按钮隐藏、收起偏好不生效。
 * `index.scss` 的媒体查询里是同值（CSS 读不到 TS 常量，改这里要两处一起改）。
 */
export const OUTLINE_STACK_MAX_WIDTH = 720;

/** 收起状态在偏好对象里的字段名：各层预览各有一个自己的对象 */
export const OUTLINE_COLLAPSED_FIELD = 'outlineCollapsed';
