/**
 * 签名授权窗：签名要读登录钥匙串里的开发者私钥，密码改在这里收，不再落到 macOS 系统弹窗上。
 *
 * 密码只在这一扇窗里活着：关掉、重新打开都从空开始，确认那一刻交给后端一次性用完。
 * 失败（最常见是密码不对）留在窗里就地重输，不把用户打回卡片重来。
 */

import { useState } from 'react';
import { Alert, Text } from '@mantine/core';

import FreeInput from '@/components/fields/FreeInput';
import ConfirmModal from '@/components/modals/ConfirmModal';

import type { SigningAuthModalProps } from './types';

import styles from './index.scss';

const SigningAuthModal = ({
  error,
  loading,
  onCancel,
  onConfirm,
  opened,
  title,
}: SigningAuthModalProps) => {
  /**
   * 已打的密码带上「属于哪一次打开」：`opened` 一翻旧值自然作废，
   * 不用在 effect 里清（清也清不掉关闭时那一次渲染）。
   */
  const [typedState, setTypedState] = useState({ opened: false, value: '' });
  const typed = typedState.opened === opened ? typedState.value : '';

  const setTyped = (value: string) => {
    setTypedState({ opened, value });
  };

  return (
    <ConfirmModal
      confirmDisabled={typed === ''}
      confirmLabel="授权并安装"
      description="签名要用登录钥匙串里的开发者私钥。这里输一次登录密码：后端拿它解锁钥匙串、把 codesign 加进可信名单，之后系统不再弹窗。密码不写盘、不进运行日志。"
      loading={loading}
      onCancel={onCancel}
      onConfirm={() => onConfirm(typed)}
      opened={opened}
      title={title}
    >
      <Text c="dimmed" mb={6} size="xs">
        就是开机 / 锁屏解锁那个密码
      </Text>
      <FreeInput
        ariaLabel="登录钥匙串密码"
        autoFocus
        onChange={setTyped}
        placeholder="登录密码"
        type="password"
        value={typed}
        width="100%"
      />
      {error === null ? null : (
        <Alert color="red" mt={10} title="没有授权" variant="light">
          <Text className={styles.errorText} size="sm">
            {error}
          </Text>
        </Alert>
      )}
    </ConfirmModal>
  );
};

export default SigningAuthModal;
