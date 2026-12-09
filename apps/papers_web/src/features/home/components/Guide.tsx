'use client';
import { PageTitle } from '@/components/common/PageTitle';

import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { useState } from 'react';
import Link from 'next/link';
import { Search, ArrowRight } from 'lucide-react';
import { MarketingShell } from '@/features/marketing/components/MarketingShell';
const articles = [
  {
    category: '시작하기',
    title: '우리 팀의 첫 부서',
    body: '프로젝트와 사람을 한 공간에 모으는 첫 단계예요.',
    steps: [
      '회사에서 부서 만들기를 선택하세요.',
      '이름과 아이콘을 설정해요. 이미지를 올리면 색상 선택이 잠겨요.',
      '게임 연결은 선택이에요. 생성 후 팀원을 초대하세요.',
    ],
    href: '/spaces/new',
    cta: '부서 만들기',
  },
  {
    category: '문서 작성',
    title: '템플릿으로 빠르게 시작하기',
    body: '주간 보고부터 출시 체크리스트까지, 맞는 양식을 찾아보세요.',
    steps: [
      '템플릿에서 검색이나 분류를 선택하세요.',
      '카드를 누르면 오른쪽에 실제 양식이 보여요.',
      '템플릿 사용으로 새 문서를 만들고 내용을 채우세요.',
    ],
    href: '/spaces/demo/templates',
    cta: '템플릿 둘러보기',
  },
  {
    category: '문서 작성',
    title: '블록으로 나만의 문서 구성',
    body: '표, 체크리스트, 이미지, 정보 패널을 조합할 수 있어요.',
    steps: [
      '본문에서 /를 입력하면 블록 메뉴가 열려요.',
      '표·목록·패널을 추가하고 블록 핸들로 위치를 바꿔요.',
      '블록 갤러리의 업무 양식을 커서 위치에 추가할 수도 있어요.',
    ],
    href: '/spaces/demo/blocks',
    cta: '블록 둘러보기',
  },
  {
    category: '검토·협업',
    title: '검토 요청에서 확정까지',
    body: '누가 확인해야 하는지, 지금 어떤 상태인지 명확하게.',
    steps: [
      '문서 정보에서 리뷰어와 참조자를 지정하세요.',
      '변경 내용을 저장한 뒤 검토를 요청해요.',
      '리뷰어가 확정하거나 사유와 함께 반려해요. 보드에서 상태를 확인하세요.',
    ],
    href: '/spaces/demo/board',
    cta: '보드 살펴보기',
  },
  {
    category: '검토·협업',
    title: '댓글과 작성자의 답글',
    body: '피드백은 문서 옆에, 답변은 해당 댓글 아래에 남아요.',
    steps: [
      '리뷰어와 참조자가 코멘트를 남길 수 있어요.',
      '작성자는 각 댓글에 한 번 답글을 남길 수 있어요.',
      '반려 사유도 코멘트에서 확인해 수정 방향을 정하세요.',
    ],
    href: '/spaces/demo/docs/로딩%20시간%20최적화%20개선%20보고',
    cta: '검토 화면 보기',
  },
  {
    category: '검토·협업',
    title: '구성원과 역할 관리',
    body: '관리자·임원·팀장·직원의 역할을 한눈에 살펴보세요.',
    steps: [
      '구성원에서 조직도 또는 리스트 보기를 선택하세요.',
      '관리 권한이 있다면 더보기에서 역할 변경을 선택해요.',
      '확인 팝업에서 대상을 확인한 뒤 적용하세요.',
    ],
    href: '/spaces/demo/members',
    cta: '조직도 살펴보기',
  },
  {
    category: '보고서·검색',
    title: '유저 반응 보고서 읽기',
    body: '숫자의 변화와 유저의 목소리를 함께 확인하세요.',
    steps: [
      '전달받은 보고서에서 원하는 주차를 여세요.',
      '추천 비율·속성별 분포·대표 리뷰를 함께 살펴봐요.',
      '과거 주차와 비교하거나 필요한 항목을 PDF로 내보내세요.',
    ],
    href: '/spaces/demo/reports/week4',
    cta: '보고서 보기',
  },
  {
    category: '보고서·검색',
    title: '오목이에게 물어보기',
    body: '문서를 찾거나 다음 초안의 시작점을 함께 생각해요.',
    steps: [
      '오른쪽 오목이 버튼을 눌러 대화를 여세요.',
      '찾고 싶은 문서나 초안의 목적을 구체적으로 적어요.',
      'Enter로 전송, Shift+Enter로 줄바꿈해요. 생성 결과는 확인 후 사용하세요.',
    ],
    href: '/preview/home',
    cta: '홈에서 시작하기',
  },
  {
    category: '시작하기',
    title: '내 계정과 알림 설정',
    body: '팀이 나를 알아볼 수 있도록 프로필을 채워보세요.',
    steps: [
      '좌측 하단 프로필을 클릭해 마이페이지를 여세요.',
      '이름·직무·프로필 사진을 편집한 뒤 저장해요.',
      '알림 탭에서 필요한 알림을 골라 확인하세요.',
    ],
    href: '/me',
    cta: '마이페이지 열기',
  },
];
export function Guide() {
  const [q, Q] = useState(''),
    [category, C] = useState('전체');
  const visible = articles.filter(
    (a) =>
      (category === '전체' || a.category === category) &&
      [a.title, a.body, ...a.steps].join(' ').includes(q.trim()),
  );
  return (
    <MarketingShell>
      <section className={marketingClassNames('guideHero')} data-reveal>
        <span className={marketingClassNames('marketEyebrow')}>
          THE PAPERS FIELD GUIDE
        </span>
        <PageTitle>
          처음의 한 장부터,
          <br />
          팀의 다음 한 걸음까지.
        </PageTitle>
        <p>
          지금 필요한 기능부터 알아보세요.
          <br />각 업무 화면의 오른쪽 물음표에서도 사용법을 확인할 수 있어요.
        </p>
        <label className={marketingClassNames('guideSearch')}>
          <Search />
          <input
            type="search"
            aria-label="가이드 검색"
            placeholder="템플릿, 댓글, 부서…"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
        </label>
      </section>
      <section className={marketingClassNames('guideBody')}>
        <div
          className={marketingClassNames('guideFilters')}
          aria-label="가이드 분류"
        >
          {['전체', '시작하기', '문서 작성', '검토·협업', '보고서·검색'].map(
            (c) => (
              <button
                key={c}
                aria-pressed={category === c}
                onClick={() => C(c)}
              >
                {c}
              </button>
            ),
          )}
        </div>
        <div className={marketingClassNames('guideGrid')}>
          {visible.map((a) => (
            <article className={marketingClassNames('guideCard')} key={a.title}>
              <small>{a.category}</small>
              <h2>{a.title}</h2>
              <p>{a.body}</p>
              <details>
                <summary>단계별로 알아보기</summary>
                <ol>
                  {a.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </details>
              <Link
                className={marketingClassNames('marketTextLink')}
                href={a.href}
              >
                {a.cta}
                <ArrowRight size={15} />
              </Link>
            </article>
          ))}
        </div>
        {!visible.length && (
          <p className={marketingClassNames('guideEmpty')}>
            검색 결과가 없어요. 다른 단어로 찾아보세요.
          </p>
        )}
        <div className={marketingClassNames('guideHelp')}>
          <div>
            <h2>아직 궁금한 점이 있나요?</h2>
            <p>사용 중 어려운 점이나 필요한 기능을 알려주세요.</p>
          </div>
          <Link href="/contact" className={marketingClassNames('marketButton')}>
            문의하기 <ArrowRight size={17} />
          </Link>
        </div>
      </section>
    </MarketingShell>
  );
}
