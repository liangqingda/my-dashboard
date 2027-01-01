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

/**
 * 已经处理过的那一版（点了刷新，或直接关掉提示）。
 *
 * 只在内存里去重不够：关掉提示后整页再进来一次 `notifiedRef` 就是新的，
 * 同一版又会弹一遍——「刚点过又提示」就是这么来的。记在本地，换版本时键自然失配。
 */
const DISMISSED_KEY = 'app:build-notice-dismissed';

const readDismissedBuildId = (): string | null => {
  try {
    return localStorage.getItem(DISMISSED_KEY);
  } catch {
    return null;
  }
};

const markDismissedBuildId = (buildId: string): void => {
  try {
    localStorage.setItem(DISMISSED_KEY, buildId);
  } catch {
    /* 存储不可用（隐私模式 / 禁用存储）也不该反过来变成反复打扰，最差只是本页内去重 */
  }
};

/** 读一次远端版本；端点缺失 / 断网 / 被取消都回 null（查不到就当没有新版本） */
const readRemoteBuildId = async (
  signal: AbortSignal,
): Promise<string | null> => {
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

/**
 * 弹一条常驻提示：不自动收，点「刷新」才走，免得提示在用户看完之前自己消失。
 *
 * 无论走哪条路（点刷新 / 点 × 关掉）都把这一版记成「处理过」：刷新没拿到新产物时
 * 页面还是旧版，不记的话下一次进前台又会弹同一条。
 */
const showUpdateNotice = (buildId: string): void => {
  notify({
    autoClose: false,
    id: NOTICE_ID,
    message: (
      <Group gap="sm" wrap="nowrap">
        <Text size="sm">新版本已经构建好，刷新后生效</Text>
        <Button
          onClick={() => {
            markDismissedBuildId(buildId);
            reloadPage();
          }}
          size="compact-sm"
          variant="light"
        >
          刷新
        </Button>
      </Group>
    ),
    onClose: () => {
      markDismissedBuildId(buildId);
    },
    title: '页面已更新',
  });
};

/**
 * 「页面是新版本了」的提醒。
 *
 * 只在页面重新可见、窗口重新聚焦时查一次版本端点（不做后台轮询，见 AGENTS.md 的轮询纪律）：
 * 构建完成时用户多半在别的标签页或别的窗口，回到这个页面才需要决定要不要刷新。
 * 不自动刷新——置物架窗口、视频进度都活在这份内存里，刷不刷由用户决定。
 */
const BuildUpdateNotice = () => {
  /**
   * 已经处理过的那一版（提示过 / 用户关掉）：同一版只处理一次。
   * 记的是版本号而不是布尔值——关掉之后又来一版新的，还得能提示。
   */
  const handledRef = useRef<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    const check = async (): Promise<void> => {
      const buildId = await readRemoteBuildId(controller.signal);

      if (buildId === null || buildId === __BUILD_ID__) {
        return;
      }

      /** 这一版这次已经处理过：不在同一份页面里反复弹；换一版仍会重新判断 */
      if (handledRef.current === buildId) {
        return;
      }

      /** 这一版点过刷新 / 关过提示：不再打扰，等下一版构建再说 */
      if (buildId === readDismissedBuildId()) {
        handledRef.current = buildId;

        return;
      }

      /*
       * 焦点与可见性几乎同时到，两次检查可能都在途：这里再写一次也没关系，
       * `notify` 用同一个 id，后来的会原地替换而不是叠一条。
       */
      handledRef.current = buildId;
      showUpdateNotice(buildId);
    };

    const handleVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') {
        void check();
      }
    };

    const handleFocus = (): void => {
      void check();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);

    return () => {
      controller.abort();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  return null;
};

export default BuildUpdateNotice;
