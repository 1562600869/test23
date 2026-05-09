import React from 'react';
import { Button, Tooltip } from 'antd';
import type { ButtonProps } from 'antd';
import { useAuth } from '@/context/AuthContext';

interface PermissionButtonProps extends ButtonProps {
  permission: string;
  disabledTip?: string;
}

export const PermissionButton: React.FC<PermissionButtonProps> = ({
  permission,
  disabledTip = '您没有权限执行此操作',
  children,
  disabled,
  ...rest
}) => {
  const { hasPermission } = useAuth();
  const hasAccess = hasPermission(permission);

  const buttonElement = (
    <Button
      {...rest}
      disabled={disabled || !hasAccess}
    >
      {children}
    </Button>
  );

  if (!hasAccess) {
    return (
      <Tooltip title={disabledTip}>
        <span>{buttonElement}</span>
      </Tooltip>
    );
  }

  return buttonElement;
};

export default PermissionButton;
