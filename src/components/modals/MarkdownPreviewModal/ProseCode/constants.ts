/**
 * 代码块（`ProseCode`）的常量：折叠阈值、行号门槛、语言角标文案。
 *
 * 颜色与尺寸不在这里——都取 `src/styles/global.scss` 的 `--app-code-*` 令牌，
 * 样式写在同目录的 `index.scss`。
 */

/**
 * 超过多少行就折叠。
 *
 * 20 行上下正好是一屏正文的高度：短于它的块整段读得完，多一层「展开」只是多一次点击；
 * 长于它的块（整段 SQL、配置）留着会把下一篇标题顶出屏幕。
 */
export const COLLAPSE_LINE_LIMIT = 24;

/** 单行的块不给行号：一行代码旁边挂一个孤零零的「1」只是噪音 */
export const LINE_NUMBER_MIN_LINES = 2;

/** 没有语言角标时留给复制按钮的那一格宽度由 flex 撑开，这里只放文案 */
export const COPY_CODE_LABEL = '复制代码';

/** head 上折行开关的两档文案：未折行提示「换行展示」，折行中提示「取消换行」；未折行时按钮只在代码横向装不下时出现，折行后保留作为取消入口 */
export const WRAP_CODE_LABEL = '换行展示';

export const UNWRAP_CODE_LABEL = '取消换行';

/** 围栏写了语言但没登记 grammar 时的说明：角标仍显示作者写的 token，后面跟这一句 */
export const UNSUPPORTED_LANGUAGE_HINT = '未支持着色';

/** 折叠条上的两个动作文案 */
export const EXPAND_CODE_LABEL = '展开全部';

export const COLLAPSE_CODE_LABEL = '收起';

/**
 * 登记过的语言 → 角标文案（`ts` / `typescript` 都给 `TypeScript`）。
 *
 * 键跟着围栏能写的 token 走：规范名与 grammar 自带的短写（`ts` / `sh` / `yml`…）都要有一行，
 * 因为查表用的是作者写的那串原文。查不到就退回 token 本身，添了 grammar 忘了配文案也不会
 * 渲染成空角标；「这门语言认不认识」不在这里判，走 `isCodeLanguageRegistered`。
 */
export const LANGUAGE_LABELS: Record<string, string> = {
  bash: 'Bash',
  css: 'CSS',
  diff: 'Diff',
  docker: 'Dockerfile',
  dockerfile: 'Dockerfile',
  html: 'HTML',
  http: 'HTTP',
  javascript: 'JavaScript',
  js: 'JavaScript',
  json: 'JSON',
  jsx: 'JavaScript',
  markdown: 'Markdown',
  md: 'Markdown',
  plaintext: '纯文本',
  py: 'Python',
  python: 'Python',
  scss: 'SCSS',
  sh: 'Bash',
  sql: 'SQL',
  svg: 'HTML',
  text: '纯文本',
  ts: 'TypeScript',
  tsx: 'TypeScript',
  txt: '纯文本',
  typescript: 'TypeScript',
  xml: 'XML',
  yaml: 'YAML',
  yml: 'YAML',
  zsh: 'Bash',
};
