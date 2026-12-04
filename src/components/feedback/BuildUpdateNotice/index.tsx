import { useEffect, useRef } from 'react';
import { Button, Group, Text } from '@mantine/core';

import { reloadPage } from '@/utils/chunk-load';
import { notify } from '@/utils/notify';

/**
 * 版本端点：构建时由 `scripts/vite/build-version.ts` 写进 `dist/version.json`，
 * preview 当静态文件发；dev 由同名中间件直接回 `dev`。
 */
const VERSION_ENDPOINT = '/version.json';

/** 提示条的 id：同一个版本只挂一条，重复弹会叠成一摞 */
const NOTICE_ID = 'build-update';

/** 读一次远端版本；端点缺失 / 断网 / 被取消都回 null（查不到就当没有新版本） */
const readRemoteBuildId = async (signal: AbortSignal): Promise<string | null> => {
  try {
    const response = await fetch(VERSION_ENDPOINT, {
      cache: 'no-store',
      signal,
    });

    if (!response.ok) {
      return null;
    }

    const payload: unknown = await response.json();

    if (
      typeof payload === 'object' &&
      payload !== null &&
      'buildId' in payload &&
      typeof payload.buildId === 'string'
    ) {
      return payload.buildId;
    }

    return null;
  } catch {
    /*
     * 这里故意静默：它只是一个「可以刷新了」的提示，端点不在（比如静态托管在别处）、
     * 断网、组件卸载时取消，都不该给用户弹错误——页面本身照常能用。
     */
    return null;
  }
};

/** 弹一条常驻提示：不自动收，点「刷新」才走，免得提示在用户看完之前自己消失 */
const showUpdateNotice = (): void => {
  notify({
    autoClose: false,
    id: NOTICE_ID,
    message: (
      <Group gap="sm" wrap="nowrap">
        <Text size="sm">新版本已经构建好，刷新后生效</Text>
        <Button onClick={reloadPage} size="compact-sm" variant="light">
          刷新
        </Button>
      </Group>
    ),
    title: '页面已更新',
  });
};

/**
 * 「页面是新版本了」的提醒。
 *
 * 只在页面重新可见、窗口重新聚焦时查一次版本端点（不做后台轮询，见 AGENTS.md 的轮询纪律）：
 * 构建完成时用户多半在别的标签页或别的窗口，回到这个页面才需要决定要不要刷新。
 * 不自动刷新——程序坞窗口、视频进度都活在这份内存里，刷不刷由用户决定。
 */
const BuildUpdateNotice = () => {
  /** 已经提示过就不再查也不再弹：同一版只提醒一次 */
  const notifiedRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();

    const check = async (): Promise<void> => {
      if (notifiedRef.current) {
        return;
      }

      const buildId = await readRemoteBuildId(controller.signal);

      if (buildId === null || buildId === __BUILD_ID__) {
        return;
      }

      /*
       * 焦点与可见性几乎同时到，两次检查可能都在途：这里再写一次也没关系，
       * `notify` 用同一个 id，后来的会原地替换而不是叠一条。
       */
      notifiedRef.current = true;
      showUpdateNotice();
    };

    const onVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') {
        void check();
      }
    };

    const onFocus = (): void => {
      void check();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onFocus);

    return () => {
      controller.abort();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  return null;
};

export default BuildUpdateNotice;
