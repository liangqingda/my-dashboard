/**
 * 预览能力桥的 Provider：挂在 App 层，置物架窗口与页面之间只有这一份运行期能力。
 */

import { useState } from 'react';
import type { ReactNode } from 'react';

import {
  PreviewShelfActionsContext,
  PreviewShelfActionsSetterContext,
} from '../context';
import type { PreviewShelfActions } from '../types';

type PreviewShelfActionsProviderProps = {
  children: ReactNode;
};

const PreviewShelfActionsProvider = ({
  children,
}: PreviewShelfActionsProviderProps) => {
  const [actions, setActions] = useState<PreviewShelfActions | null>(null);

  return (
    <PreviewShelfActionsSetterContext.Provider value={setActions}>
      <PreviewShelfActionsContext.Provider value={actions}>
        {children}
      </PreviewShelfActionsContext.Provider>
    </PreviewShelfActionsSetterContext.Provider>
  );
};

export default PreviewShelfActionsProvider;
