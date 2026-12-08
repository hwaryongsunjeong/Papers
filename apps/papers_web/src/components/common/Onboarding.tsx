'use client';
import { authClassNames } from "@/features/auth/components/authStyles";


import type { MouseEventHandler, ReactNode } from 'react';
import { Layout, Panel, Right } from '@/components/common/AuthLayout';
import { AuthBrand } from '@/features/auth/components/AuthControls';
import { AccountSteps } from '@/features/auth/components/AccountSteps';

export function Onboarding({
  caption,
  detail,
  title,
  description,
  children,
  company = false,
  onBrandClick,
  className = '',
}: {
  caption: ReactNode;
  detail: string;
  title: string;
  description: string;
  children: ReactNode;
  company?: boolean;
  className?: string;
  onBrandClick?: MouseEventHandler<HTMLAnchorElement>;
}) {
  return (
    <Layout>
      <Panel className={authClassNames("pb-onboarding-onboarding-art")}>
        <h2>{caption}</h2>
        <p>{detail}</p>
      </Panel>
      <Right>
        <div className={authClassNames('pb-onboarding-onboarding-content ' + className)}>
          <header>
            <AuthBrand onClick={onBrandClick} />
            {company && <AccountSteps current={2} />}
            <h1>{title}</h1>
            <p>{description}</p>
          </header>
          {children}
        </div>
      </Right>
    </Layout>
  );
}
