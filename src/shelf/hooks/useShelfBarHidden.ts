/**
 * 这一页不画置物架条：置物架页本身就把架里的条目铺在正文里，底部再压一条同样的东西只是重复。
 *
 * 判断只认路由一份：架条渲染、架窗尺寸判据（`useShelfBarShown`）与快捷键 `J` 都读它，
 * 三处各写一句 pathname 比对就会漂。条目、窗口与存储都不受影响——离开这一页架条照旧按存着的开合态出现。
 */

import { useLocation } from 'react-router';

import { SHELF_PAGE_PATH } from '../constants';

export const useShelfBarHidden = (): boolean =>
  useLocation().pathname === SHELF_PAGE_PATH;
