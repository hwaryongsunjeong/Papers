'use client';
import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { Motion } from '@/components/common/Motion';

import { WorkspacePrimary } from '@/features/workspace/components/WorkspacePrimitives';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Site } from '@/features/marketing/components/PublicLayout';
export function Missing() {
  const router = useRouter();
  return (
    <Site className={marketingClassNames('missingPage')}>
      <section
        className={marketingClassNames('missingScene')}
        style={{
          maxWidth: 792,
          minHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          margin: 'auto',
          padding: 16,
          textAlign: 'center',
        }}
      >
        <Motion preset="missingFloat">
          <Image
            src="/images/not-found.webp"
            alt="지도를 들고 있는 오목이와 숫자 404"
            width={760}
            height={507}
            sizes="(max-width: 800px) calc(100vw - 32px), 760px"
            style={{ width: '100%', height: 'auto' }}
          />
        </Motion>
        <span className={marketingClassNames('missingEyebrow')}>
          404 / PAGE NOT FOUND
        </span>
        <Motion preset="missingEnter">
          <h1>찾으시는 페이지가 접혀서 사라졌어요</h1>
        </Motion>
        <Motion preset="missingEnter">
          <p>
            주소가 바뀌었거나 삭제된 페이지일 수 있어요.
            <br />
            오목이가 지도를 들고 같이 찾아볼게요.
          </p>
        </Motion>
        <Motion preset="missingEnter">
          <div className={marketingClassNames('missingActions')}>
            <WorkspacePrimary>
              <Link
                className={marketingClassNames('btn primary')}
                href="/welcome"
              >
                홈으로 가기
              </Link>
            </WorkspacePrimary>{' '}
            <button
              onClick={() => {
                if (history.length > 1) history.back();
                else router.push('/');
              }}
            >
              이전 페이지
            </button>
          </div>
        </Motion>
        <Motion preset="missingEnter">
          <p className={marketingClassNames('missingHelp')}>
            길을 찾는 데 도움이 필요하다면{' '}
            <Link href="/guide">사용 가이드</Link>를 확인해 보세요.
          </p>
        </Motion>
      </section>
    </Site>
  );
}
