'use client';
import { emailField, passwordField, fieldMessage } from '../schemas/fields';
import { authClassNames } from '@/features/auth/components/authStyles';

import { useEffect, useState, type ComponentProps } from 'react';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import { Brand } from '@/components/common/AuthLayout';
import {
  Input,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  Button,
} from '@/components/ui';

export function AuthBrand(props: Omit<ComponentProps<typeof Link>, 'href'>) {
  return (
    <Link
      href="/"
      className={authClassNames('authBrand')}
      aria-label="Papers 홈"
      {...props}
    >
      <Brand />
    </Link>
  );
}

export function PasswordInput(props: ComponentProps<typeof Input>) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className={authClassNames('authPassword')}>
      <Input {...props} type={visible ? 'text' : 'password'} />
      <button
        type="button"
        aria-label={visible ? '비밀번호 숨기기' : '비밀번호 표시'}
        aria-pressed={visible}
        disabled={props.disabled}
        onClick={() => setVisible(!visible)}
      >
        <Icon size={18} aria-hidden />
      </button>
    </div>
  );
}

export function AuthToast({ message }: { message: string }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 2500);
    return () => window.clearTimeout(timer);
  }, []);
  return visible ? (
    <p className={authClassNames('authToast')} role="status">
      {message}
    </p>
  ) : null;
}

export function emailError(value: string) {
  return fieldMessage(emailField, value);
}
export function passwordError(value: string) {
  return fieldMessage(passwordField, value);
}

export function AuthLeaveDialog({
  open,
  onOpenChange,
  onLeave,
}: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  onLeave: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onPointerDownOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          document.querySelector<HTMLAnchorElement>('.authBrand')?.focus();
        }}
      >
        <DialogTitle>작성 중인 화면에서 나갈까요?</DialogTitle>
        <DialogDescription>
          저장하지 않은 회사 정보는 사라져요.
        </DialogDescription>
        <div className={'flex justify-end gap-2'}>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            취소
          </Button>
          <Button type="button" onClick={onLeave}>
            나가기
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
