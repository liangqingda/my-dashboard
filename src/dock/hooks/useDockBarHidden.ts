/**
 * 这一页不画程序坞条：程序坞页本身就把坞里的条目铺在正文里，底部再压一条同样的东西只是重复。
 *
 * 判断只认路由一份：坞条渲染、坞窗尺寸判据（`useDockBarShown`）与快捷键 `J` 都读它，
 * 三处各写一句 pathname 比对就会漂。条目、窗口与存储都不受影响——离开这一页坞条照旧按存着的开合态出现。
 */

import { useLocation } from 'react-router';

import { DOCK_PAGE_PATH } from '../constants';

export const useDockBarHidden = (): boolean =>
  useLocation().pathname === DOCK_PAGE_PATH;
