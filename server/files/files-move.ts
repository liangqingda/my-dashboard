import { cp, mkdtemp, realpath, rm } from 'node:fs/promises';
import path from 'node:path';

/**
 * 跨文件系统先复制到目标盘的临时目录，排他发布成功后才删除源条目。
 * 发布前失败清理临时副本。源删除失败时保留目标并明确报告。
 */
export const moveAcrossDevices = async (
  source: string,
  target: string,
  publish: (source: string, target: string) => Promise<void>,
): Promise<void> => {
  const sourcePath = await realpath(source);
  const targetDir = await realpath(path.dirname(target));

  if (targetDir === sourcePath || targetDir.startsWith(`${sourcePath}${path.sep}`)) {
    throw new Error('不能把文件夹移动到它自身或其子文件夹内');
  }

  const staging = await mkdtemp(path.join(targetDir, '.dashboard-move-'));
  const copy = path.join(staging, 'entry');

  try {
    await cp(source, copy, {
      dereference: false,
      errorOnExist: true,
      force: false,
      preserveTimestamps: true,
      recursive: true,
      verbatimSymlinks: true,
    });
    await publish(copy, target);

    try {
      await rm(source, { recursive: true });
    } catch {
      throw new Error('目标副本已保存，但源条目删除失败，请检查两处内容');
    }
  } finally {
    await rm(staging, { force: true, recursive: true }).catch(() => undefined);
  }
};
