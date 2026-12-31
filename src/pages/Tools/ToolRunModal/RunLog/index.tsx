/**
 * 进度区：读记录时就地转圈、还没跑过给空态；跑着居中给呼吸三点，收场后才贴出完整输出。
 */

import { Loader } from '@mantine/core';

import type { RunLogProps } from './types';

import styles from './index.scss';

/**
 * 过程中不展示逐行构建日志：跑着时居中只给一枚呼吸的三点，说明「还在处理」而不是卡住；
 * 终端输出留在后端记录里，真要看整段日志再回后端补读（`last-run`）。
 */
const RunLog = ({ loading, run }: RunLogProps) => {
  if (loading) {
    return (
      <div className={styles.placeholder}>
        <Loader size={14} />
        正在读取记录
      </div>
    );
  }

  if (run === undefined) {
    return <div className={styles.placeholder}>还没有运行记录</div>;
  }

  if (run.status === 'running') {
    return (
      <div aria-label="安装进行中" className={styles.placeholder} role="status">
        <span className={styles.waiting}>
          <span className={styles.waitingDot} />
          <span className={styles.waitingDot} />
          <span className={styles.waitingDot} />
        </span>
      </div>
    );
  }

  /** 收场后才把完整输出贴出来：成功给结果，失败给失败原因对应的整段尾部输出 */
  return <pre aria-label="安装记录" className={styles.log}>{run.output}</pre>;
};

export default RunLog;
