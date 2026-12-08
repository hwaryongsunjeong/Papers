'use client';
import { WorkspacePrimary } from '@/features/workspace/components/WorkspacePrimitives';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Site } from '@/features/marketing/components/PublicLayout';
export function Missing() {
  const router = useRouter();
  return (
    <Site className="missingPage">
      <section
        className="missingScene"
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
        <Image
          src="/images/not-found.webp"
          alt="지도를 들고 있는 오목이와 숫자 404"
          width={760}
          height={507}
          sizes="(max-width: 800px) calc(100vw - 32px), 760px"
          style={{ width: '100%', height: 'auto' }}
        />
        <span className="missingEyebrow">404 / PAGE NOT FOUND</span>
        <h1>찾으시는 페이지가 접혀서 사라졌어요</h1>
        <p>
          주소가 바뀌었거나 삭제된 페이지일 수 있어요.
          <br />
          오목이가 지도를 들고 같이 찾아볼게요.
        </p>
        <div className="missingActions">
          <WorkspacePrimary><Link className="btn primary" href="/welcome">
            홈으로 가기
          </Link></WorkspacePrimary>{' '}
          <button
            onClick={() => {
              if (history.length > 1) history.back();
              else router.push('/');
            }}
          >
            이전 페이지
          </button>
        </div>
        <p className="missingHelp">
          길을 찾는 데 도움이 필요하다면 <Link href="/guide">사용 가이드</Link>
          를 확인해 보세요.
        </p>
      </section>
    </Site>
  );
}
