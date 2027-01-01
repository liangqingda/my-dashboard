/**
 * 读取文件页登记进置物架的预览能力；页面没挂载时返回 null。
 */

import { useContext } from 'react';

import { PreviewShelfActionsContext } from '../context';

export const usePreviewShelfActions = () => useContext(PreviewShelfActionsContext);
