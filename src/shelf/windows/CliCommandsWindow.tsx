/**
 * 置物架里的全局快捷命令窗：快照不存清单，恢复时与页面弹窗共用 `useCliCommands`
 * 重新拉取本机 shell 配置。正文组件同样复用页面那一份，不在架窗另写一套列表。
 */

import { IconRefresh } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import FreeModal from '@/components/modals/FreeModal';
import type { FreeModalShelf } from '@/components/modals/FreeModal/types';

import CommandsBody from '@/pages/Services/QuickCommands/CommandsBody';
import { useCliCommands } from '@/pages/Services/QuickCommands/hooks/useCliCommands';

import type { ShelfWindowProps } from '../types';

const CliCommandsWindow = ({ entry, onRequestClose }: ShelfWindowProps) => {
  const cli = useCliCommands(true);

  /* 清单回来前先挂骨架；列表就位后再解除开窗动画等待 */

  if (entry.kind !== 'cli-commands') {
    return null;
  }

  const shelf: FreeModalShelf = {
    id: entry.id,
    surfaceId: entry.id,
    kind: 'cli-commands',
    origin: 'shelf',
    snapshot: {},
    title: entry.title,
  };

  return (
    <FreeModal
      closeLabel="关闭全局快捷命令"
      frame="fixed"
      headerActions={
        <FreeIconAction
          disabled={!cli.agentOnline || cli.loading}
          label="刷新快捷命令"
          onClick={cli.refresh}
        >
          <IconRefresh aria-hidden="true" size={18} />
        </FreeIconAction>
      }
      onClose={onRequestClose}
      opened
      shelf={shelf}
      size="min(560px, 92vw)"
      title={entry.title}
    >
      <CommandsBody {...cli} />
    </FreeModal>
  );
};

export default CliCommandsWindow;
