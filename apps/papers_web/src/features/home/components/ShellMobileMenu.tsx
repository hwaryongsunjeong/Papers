'use client';
import { searchClassNames } from "@/features/search/components/searchStyles";

import { catalogClassNames } from "@/features/catalog/components/catalogStyles";

import { homeClassNames } from "@/features/home/components/homeStyles";

import { Menu as MenuIcon } from 'lucide-react';

import Link from 'next/link';

import { Dialog, DialogTrigger, DialogContent, DialogTitle } from '@/components/ui';

import type { AppFrameState } from '../hooks/useAppFrame';

export function ShellMobileMenu(model: AppFrameState) {
 const { items, mobileMenu, setMobileMenu } = model;
 return (
          <Dialog open={mobileMenu} onOpenChange={setMobileMenu}>
            <DialogTrigger asChild>
              <button className={searchClassNames(catalogClassNames(homeClassNames("menuToggle")))}>
                <MenuIcon size={17} /> 메뉴
              </button>
            </DialogTrigger>
            <DialogContent
              aria-describedby={undefined}
              onPointerDownOutside={(event) => event.preventDefault()}
              className={searchClassNames(catalogClassNames("max-h-[85dvh] overflow-y-auto rounded-2xl p-6 [&_nav]:grid [&_nav]:gap-2 [&_nav_a]:p-2"))}
            >
              <DialogTitle>전체 메뉴</DialogTitle>
              <div
                onClick={(event) => {
                  if ((event.target as HTMLElement).closest('a'))
                    setMobileMenu(false);
                }}
              >
                <nav aria-label="페이지 이동">
                  {[
                    ...items,
                    {
                      id: 'notifications',
                      label: '알림',
                      href: '/notifications',
                    },
                    { id: 'me', label: '내 정보', href: '/me' },
                  ].map((item) => (
                    <Link
                      key={item.id}
                      className={searchClassNames(catalogClassNames("rounded-lg px-3 py-2.5 text-sm text-foreground no-underline hover:bg-muted focus-visible:outline-primary"))}
                      href={item.href}
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
              </div>
            </DialogContent>
          </Dialog>
 );
}
