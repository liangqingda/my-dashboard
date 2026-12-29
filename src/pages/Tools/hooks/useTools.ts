/**
 * 工具清单取数：读取后端注册表登记的命令，带加载态与错误文案。
 */

import { useCallback, useEffect, useState } from 'react';

import type { ToolEntry } from '@/contracts/tools';
import { fetchTools } from '@/services/tools';
import { getErrorMessage } from '@/utils/error';

export const useTools = () => {
  const [tools, setTools] = useState<ToolEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback((): Promise<void> => {
    const load = async () => {
      try {
        const list = await fetchTools();

        setTools(list);
        setError('');
      } catch (err) {
        setError(getErrorMessage(err, '读取工具命令失败'));
      } finally {
        setLoading(false);
      }
    };

    return load();
  }, []);

  // 进入页面读一次；之后由标题栏刷新按钮触发补刷
  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { tools, loading, error, refresh };
};
