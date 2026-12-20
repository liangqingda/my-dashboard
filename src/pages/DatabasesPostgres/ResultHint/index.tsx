/**
 * 结果列的详情提示：失败原因 / 快照路径不折进语句列占行高，收成一枚 info 图标，
 * 指到时才挂 Tooltip（列表不常驻定位实例，见 `useHoverIntent`）；两条都没有就不渲染。
 *
 * 数据库报错可以很长，提示撑满上限后要能在 tip 里滚：内容体挂 `.app-tip-body`，
 * 浮层接指针（`interactive`）并用 `closeDelay` 兜住「跨空隙」那一下。
 */

import { useRef } from 'react';
import { Tooltip } from '@mantine/core';
import { IconInfoCircle } from '@tabler/icons-react';

import { HOVER_LAYER_GRACE_MS, useHoverIntent } from '@/hooks/useHoverIntent';

import styles from './index.scss';

type ResultHintProps = {
  /** 失败原因；成功或无原因时为空 */
  message: string;
  /** 执行前快照路径；没有快照时为空 */
  snapshot: string;
};

const ResultHint = ({ message, snapshot }: ResultHintProps) => {
  const hintRef = useRef<HTMLSpanElement | null>(null);
  const [active, handlers, tipHandlers] = useHoverIntent(undefined, {
    closeDelay: HOVER_LAYER_GRACE_MS,
  });

  return (
    <>
      <span className={styles.hint} ref={hintRef} {...handlers}>
        <IconInfoCircle aria-hidden="true" size={13} stroke={1.9} />
      </span>
      {active ? (
        <Tooltip
          interactive
          label={
            <div className="app-tip-body" {...tipHandlers}>
              {message ? <div>{`失败原因：${message}`}</div> : null}
              {snapshot ? <div>{`快照：${snapshot}`}</div> : null}
            </div>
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
