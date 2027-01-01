/**
 * 全局快捷命令弹窗：展示 ~/.zshrc 中的别名与函数。
 * 数据由 agent 动态解析下发（GET /api/cli-commands），
 * 打开弹窗时读取别名/函数，无需改前端代码。
 * 每个分组一张表格（命令 | 说明 | 复制），点击整行可复制；分组表格组件在 CommandGroupTable 里。
 */

import { useState } from 'react';
import { IconRefresh, IconTerminal2 } from '@tabler/icons-react';

import FreeIconAction from '@/components/buttons/FreeIconAction';
import FreeModal from '@/components/modals/FreeModal';
import type { FreeModalShelf } from '@/components/modals/FreeModal/types';

import CommandsBody from './CommandsBody';
import { useCliCommands } from './hooks/useCliCommands';

/** 这扇窗全站只有一份：稳定 id 固定，重复收起只替换同一条 */
const SHELF_ID = 'cli-commands:global';

const QUICK_COMMANDS_SHELF: FreeModalShelf = {
  id: SHELF_ID,
  kind: 'cli-commands',
  origin: 'page',
  snapshot: {},
  title: '全局快捷命令',
};

/** 全局快捷命令弹窗（动态读取 ~/.zshrc）；触发入口是标题栏的图标按钮 */
const QuickCommands = () => {
  const [opened, setOpened] = useState(false);
  const cli = useCliCommands(opened);

  return (
    <>
      <FreeIconAction
        label="全局快捷命令"
        onClick={() => setOpened(true)}
      >
        <IconTerminal2 aria-hidden="true" size={18} />
      </FreeIconAction>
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
        onClose={() => setOpened(false)}
        opened={opened}
        shelf={QUICK_COMMANDS_SHELF}
        size="min(560px, 92vw)"
        title="全局快捷命令"
      >
        <CommandsBody {...cli} />
      </FreeModal>
    </>
  );
};

export default QuickCommands;
