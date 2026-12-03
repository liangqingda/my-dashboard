/**
 * 坞窗里的「编辑」（改名）：页面不在时由窗口自己起文件页那扇改名弹窗。
 *
 * 页面还挂着时仍优先用页面登记的 `onRequestEdit`（那一扇弹窗与页面列表同源）；
 * 页面不在就用这份：改名落到磁盘后，把窗口这份列表换到新路径，
 * 坞里存的那条交给 `renameMediaEntry` 整条换身份（条目 id 由路径派生）。
 */

import { useCallback, useState } from 'react';

import { useDockOptional } from '@/dock/hooks/useDock';
import { useMounted } from '@/hooks/useMounted';
import { getErrorMessage } from '@/utils/error';
import { notify } from '@/utils/notify';

import type { RenamingEntry } from '@/pages/Files/hooks/useEntryActions';
import { renameEntry } from '@/pages/Files/utils/files-api';

/** 改名换出来的新身份：旧路径、新名字、新路径 */
export type DockRenameResult = {
  /** 改名前的路径（列表里要换掉的就是这一条） */
  from: string;
  /** 新名字（只有名字，不带目录） */
  name: string;
  /** 改名后的完整路径：`<旧目录>/<新名字>` */
  to: string;
};

type Params = {
  /** 改名成功后换掉窗口这份列表：当前张跟着换路径，名称与地址按新路径重推 */
  applyRename: (result: DockRenameResult) => void;
};

/**
 * @returns 改名弹窗的开关、目标条目与提交动作；`onRequestEdit` 直接接预览的编辑按钮
 */
export const useDockMediaRename = ({ applyRename }: Params) => {
  const dock = useDockOptional();
  /** 一次性写操作：改名回来时窗可能已经收进程序坞，迟到响应不再写状态、也不再弹提示 */
  const mounted = useMounted();
  const [target, setTarget] = useState<RenamingEntry | null>(null);
  const [loading, setLoading] = useState(false);

  /** 预览的编辑按钮只给得到路径与名称，条目类型一律按文件算 */
  const onRequestEdit = useCallback((path: string, name: string) => {
    setTarget({ kind: 'file', name, path });
  }, []);

  const cancelRename = useCallback(() => setTarget(null), []);

  /** 提交改名：先改磁盘，再换窗口列表与坞里那条；失败只留一句提示，名字不动 */
  const commitRename = useCallback(
    async (name: string) => {
      if (target === null) {
        return;
      }

      const slash = target.path.lastIndexOf('/');
      const directory = slash === -1 ? '' : target.path.slice(0, slash + 1);
      const to = `${directory}${name}`;

      setLoading(true);

      try {
        await renameEntry(target.path, name);

        if (!mounted.current) {
          return;
        }

        applyRename({ from: target.path, name, to });
        dock?.renameMediaEntry(target.path, to, name);
      } catch (err) {
        if (!mounted.current) {
          return;
        }

        notify({
          title: '重命名失败',
          message: getErrorMessage(err, '请稍后重试'),
          color: 'red',
          autoClose: false,
        });
      } finally {
        if (mounted.current) {
          setLoading(false);
          setTarget(null);
        }
      }
    },
    [applyRename, dock, mounted, target],
  );

  return {
    cancelRename,
    commitRename,
    onRequestEdit,
    renameLoading: loading,
    renameTarget: target,
  };
};
