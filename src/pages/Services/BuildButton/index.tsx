/**
 * 页面宿主行的「构建」按钮：调宿主的 `POST /api/build` 跑一次生产构建。
 *
 * 构建只换 `dist/`，不动内存里正在跑的旧包，所以成功后提示「刷新页面生效」，
 * 不替用户刷新：他可能正看着日志或写着东西。
 */

import { useState } from 'react';
import { Button } from '@mantine/core';
import { IconHammer } from '@tabler/icons-react';

import { buildApp } from '@/services/api';
import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';

import { formatBuildDuration } from '../utils';

const BuildButton = () => {
  const [building, setBuilding] = useState(false);

  const handleBuild = async () => {
    setBuilding(true);

    try {
      const result = await buildApp();

      notify({
        title: '构建完成',
        message: `用时 ${formatBuildDuration(result.durationMs)}，刷新页面后生效`,
        color: 'teal',
        autoClose: 5000,
      });
    } catch (err) {
      notify({
        title: '构建失败',
        message: getErrorMessage(err, '请查看终端输出'),
        color: 'red',
        autoClose: false,
      });
    } finally {
      setBuilding(false);
    }
  };

  return (
    <Button
      aria-label="构建页面"
      leftSection={<IconHammer size={14} />}
      loading={building}
      onClick={() => void handleBuild()}
      size="xs"
      variant="light"
    >
      {building ? '构建中' : '构建'}
    </Button>
  );
};

export default BuildButton;
