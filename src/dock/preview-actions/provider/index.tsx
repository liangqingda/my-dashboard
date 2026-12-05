/**
 * 预览能力桥的 Provider：挂在 App 层，程序坞窗口与页面之间只有这一份运行期能力。
 */

import { useState } from 'react';
import type { ReactNode } from 'react';

import {
  PreviewDockActionsContext,
  PreviewDockActionsSetterContext,
} from '../context';
import type { PreviewDockActions } from '../types';

type PreviewDockActionsProviderProps = {
  children: ReactNode;
};

const PreviewDockActionsProvider = ({
  children,
}: PreviewDockActionsProviderProps) => {
  const [actions, setActions] = useState<PreviewDockActions | null>(null);

  return (
    <PreviewDockActionsSetterContext.Provider value={setActions}>
      <PreviewDockActionsContext.Provider value={actions}>
        {children}
      </PreviewDockActionsContext.Provider>
    </PreviewDockActionsSetterContext.Provider>
  );
};

export default PreviewDockActionsProvider;
