'use client';
import { homeClassNames } from "@/features/home/components/homeStyles";

import Link from 'next/link';
import { lightFolderColor } from '@/features/spaces/model/spaceAppearance';
import { type CSSProperties } from 'react';
import { Pin } from 'lucide-react';

import type { HomeSpace } from '@/features/home/hooks/useHomeSpaces';
import { useFolderMotion } from '../hooks/useFolderMotion';
export function SpaceFolderCard({ space, pins, pin }: { space: HomeSpace; pins: string[]; pin: (id: string) => Promise<void> }) {
 const { root, papers } = useFolderMotion();
 return (
            <article
              ref={root}
              className={homeClassNames("spaceFolder")}
              style={
                {
                  '--folder-color': lightFolderColor(space.color),
                } as CSSProperties
              }
            >
              <Link
                className={homeClassNames("folderOpen")}
                href={'/spaces/' + space.id + '/board'}
                aria-label={space.name + ' 보드 열기'}
              >
                <span className={homeClassNames("folderBack")} />
                {Array.from(
                  { length: Math.min(3, space.docs.length) },
                  (_, i) => (
                    <span ref={(node) => { papers.current[i] = node; }} className={homeClassNames('folderPaper paper' + i)} key={i}>
                      <i />
                      <i />
                      <i />
                    </span>
                  ),
                )}
                <span className={homeClassNames("folderFront")}>
                  <b>{space.name}</b>
                  <small>{space.docs.length}개 문서</small>
                </span>
              </Link>
              <button
                className={homeClassNames('folderPin ' + (pins.includes(space.id) ? 'pinned' : ''))}
                aria-label={
                  space.name +
                  ' ' +
                  (pins.includes(space.id) ? '고정 해제' : '고정')
                }
                aria-pressed={pins.includes(space.id)}
                onClick={() => pin(space.id)}
              >
                <Pin
                  size={16}
                  fill={pins.includes(space.id) ? 'currentColor' : 'none'}
                />
              </button>
            </article>
 );
}
