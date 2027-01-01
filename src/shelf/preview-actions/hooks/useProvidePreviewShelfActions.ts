/**
 * 文件页把预览能力登记到 App 层：只在页面挂载期间有效，换页后置物架窗口不再显示
 * 那些依赖页面状态的操作，而不是拿旧闭包去改一个已经卸载的页面。
 */

import { useContext, useEffect } from 'react';

import { PreviewShelfActionsSetterContext } from '../context';
import type { PreviewShelfActions } from '../types';

export const useProvidePreviewShelfActions = (
  actions: PreviewShelfActions,
): void => {
  const setter = useContext(PreviewShelfActionsSetterContext);

  useEffect(() => {
    setter?.(actions);
  }, [actions, setter]);

  useEffect(
    () => () => {
      setter?.(null);
    },
    [setter],
  );
};
