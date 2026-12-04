import { Component } from 'react';
import type { ReactNode } from 'react';
import { Button, Stack, Text, Title } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';

import { reloadPage } from '@/utils/chunk-load';
import { getErrorMessage } from '@/utils/error';

import type { AppErrorBoundaryProps, AppErrorBoundaryState } from './types';

import styles from './index.scss';

/**
 * 渲染期错误的兜底。
 *
 * 懒加载的 chunk 取不到（构建换了一版）、或页面渲染时抛错，React 会卸载整棵子树——
 * 没有边界就是白屏，连顶栏和侧栏一起消失。包一层之后只换掉出错的那一块，外壳还在，
 * 用户还能从侧栏切去别的页。
 */
class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);

    this.state = { error: null };
  }

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    return { error };
  }

  override render(): ReactNode {
    const { children, description, title } = this.props;
    const { error } = this.state;

    if (error === null) {
      return children;
    }

    return (
      <div className={styles.fallback} role="alert">
        <Stack align="center" gap="sm" maw={420}>
          <IconAlertTriangle className={styles.icon} size={26} stroke={1.6} />
          <Title order={4}>{title ?? '页面没能加载出来'}</Title>
          <Text c="dimmed" size="sm" ta="center">
            {description ??
              '多半是页面刚更新过。刷新会拿到最新版本；一直这样就把下面这行发我。'}
          </Text>
          <Button onClick={reloadPage} variant="light">
            刷新页面
          </Button>
          <Text className={styles.message} component="pre" size="xs">
            {getErrorMessage(error, '未知错误')}
          </Text>
        </Stack>
      </div>
    );
  }
}

export default AppErrorBoundary;
