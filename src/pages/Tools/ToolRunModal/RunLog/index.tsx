/**
 * 日志区：命令输出那一块——读记录时就地转圈、还没跑过给一句空态、有记录就跟着输出贴底。
 *
 * 贴底只在指针还贴着底部时追：日志一路追加，用户滚上去看历史时不该被拽回最新一行。
 * 每次打开弹窗都是重新挂载，所以「一开始贴底」不需要额外复位。
 */

import { useEffect, useRef } from 'react';
import { Loader } from '@mantine/core';

import { STICK_THRESHOLD_PX } from '../constants';

import type { RunLogProps } from './types';

import styles from './index.scss';

const RunLog = ({ loading, run }: RunLogProps) => {
  const logRef = useRef<HTMLPreElement | null>(null);
  /** 指针是否还贴着底部：贴着才追新输出 */
  const stickRef = useRef(true);

  const output = run?.output ?? '';

  // 输出追加时追底；命令跑完不再变，这一段自然空转
  useEffect(() => {
    const element = logRef.current;

    if (element === null || !stickRef.current) {
      return;
    }

    element.scrollTop = element.scrollHeight;
  }, [output]);

  const handleScroll = () => {
    const element = logRef.current;

    if (element === null) {
      return;
    }

    stickRef.current =
      element.scrollHeight - element.scrollTop - element.clientHeight <=
      STICK_THRESHOLD_PX;
  };

  if (loading) {
    return (
      <div className={styles.placeholder}>
        <Loader size={14} />
        正在读取日志
      </div>
    );
  }

  if (run === undefined) {
    return <div className={styles.placeholder}>还没有运行记录</div>;
  }

  return (
    <pre
      aria-label="安装日志"
      className={styles.log}
      onScroll={handleScroll}
      ref={logRef}
      tabIndex={0}
    >
      {output === '' ? '（命令还没有输出）' : output}
    </pre>
  );
};

export default RunLog;
