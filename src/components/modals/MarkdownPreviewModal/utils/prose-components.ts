/**
 * `FreeMarkdown` 的节点覆盖表：正文里的代码块与表格都从这里挂。
 *
 * 放在 `utils/` 不是因为它是纯函数，而是组件目录下的非组件文件只允许 `index` / `types` /
 * `constants` / `utils` 这几个名字（命名规则如此）；它本身是「两张覆盖表合成一份」的装配点。
 *
 * 必须是模块级的同一个对象——`FreeMarkdown` 按 props 浅比较做 `memo`，内联对象每次渲染都是
 * 新身份，会把整篇的解析缓存冲掉。渲染栈（插件表）仍锁在 `FreeMarkdown`，这里只加排版增量。
 */

import type { ComponentType, ReactNode } from 'react';

import { proseCodeComponents } from '../ProseCode';
import { proseTableComponents } from '../ProseTable';

/** 只声明真覆盖的那几个标签：`FreeMarkdown` 的 `components` 是宽接口，窄对象可直接传 */
type ProseComponentOverrides = Record<
  'pre' | 'table' | 'tr' | 'td' | 'th',
  ComponentType<{ children?: ReactNode }>
>;

/** 正文渲染用的覆盖表 */
export const PROSE_COMPONENTS: ProseComponentOverrides = {
  ...proseCodeComponents,
  ...proseTableComponents,
};
