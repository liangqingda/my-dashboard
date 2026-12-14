/**
 * 结果列的详情提示：失败原因 / 快照路径不折进语句列占行高，收成一枚 info 图标，
 * 指到时才挂 Tooltip（列表不常驻定位实例，见 `useHoverIntent`）；两条都没有就不渲染。
 */

import { useRef } from 'react';
import { Tooltip } from '@mantine/core';
import { IconInfoCircle } from '@tabler/icons-react';

import { useHoverIntent } from '@/hooks/useHoverIntent';

import styles from './index.scss';

type ResultHintProps = {
  /** 失败原因；成功或无原因时为空 */
  message: string;
  /** 执行前快照路径；没有快照时为空 */
  snapshot: string;
};

const ResultHint = ({ message, snapshot }: ResultHintProps) => {
  const hintRef = useRef<HTMLSpanElement | null>(null);
  const [active, handlers] = useHoverIntent();

  return (
    <>
      <span className={styles.hint} ref={hintRef} {...handlers}>
        <IconInfoCircle aria-hidden="true" size={13} stroke={1.9} />
      </span>
      {active ? (
        <Tooltip
          label={
            <>
              {message ? <div>{`失败原因：${message}`}</div> : null}
              {snapshot ? <div>{`快照：${snapshot}`}</div> : null}
            </>
          }
          opened
          target={hintRef}
          withArrow
        />
      ) : null}
    </>
  );
};

export default ResultHint;
