import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import Link from 'next/link';
import { ArrowRight, FileText, Users, CheckCheck, Search } from 'lucide-react';
import {
  MarketingShell,
  ProductCapture,
  PublicCTA,
} from '@/features/marketing/components/MarketingShell';
const stories: [
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string[],
][] = [
  [
    'write',
    '01',
    '좋은 문서는, 좋은 시작점에서.',
    '작성',
    '업무에 맞는 템플릿을 고른 뒤 표·체크리스트·패널을 블록으로 조합하세요. 빈 화면에서 고민하던 시간을 중요한 내용에 쓸 수 있어요.',
    '/images/product/editor.jpg',
    '문서 작성',
    ['업무별 템플릿', '블록 에디터', '문서 정보와 검토자'],
  ],
  [
    'review',
    '02',
    '피드백이 다음 버전으로 이어지도록.',
    '검토',
    '보드에서 상태를 확인하고, 문서 옆 코멘트에서 의견을 나누세요. 반려 사유와 작성자의 답글이 같은 맥락 안에 남습니다.',
    '/images/product/review.jpg',
    '문서 검토',
    ['지정 리뷰어', '댓글별 답글', '상태별 문서 보드'],
  ],
  [
    'share',
    '03',
    '팀이 커져도, 맥락은 가까이.',
    '공유',
    '프로젝트별 스페이스에 관련 사람과 문서를 모으세요. 조직도와 역할을 보고 누구와 함께 일하는지 알 수 있습니다.',
    '/images/product/members.jpg',
    '구성원 조직도',
    ['역할별 구성원', '스페이스 초대', '권한 확인'],
  ],
  [
    'insight',
    '04',
    '결과를 보고, 다음 질문을 만드세요.',
    '발견',
    '유저 반응 보고서에서 추천 비율과 속성별 변화를 함께 살펴보세요. 비교한 결과를 문서의 근거로 활용할 수 있어요.',
    '/images/product/report.jpg',
    '유저 반응 보고서',
    ['주차별 변화', '속성별 반응', '보고서 내보내기'],
  ],
];
export function About() {
  return (
    <MarketingShell>
      <section className={marketingClassNames('aboutHero')} data-reveal>
        <span className={marketingClassNames('marketEyebrow')}>
          MEET PAPERS
        </span>
        <h1>
          보고서를 넘어,
          <br />
          <em>팀이 일하는 흐름.</em>
        </h1>
        <p>
          Papers는 문서 작성·검토·전달을 연결하는 협업 플랫폼입니다.
          <br />잘 정리된 문서가 팀의 지식이 되고, 다음 결정의 근거가 되도록
          돕습니다.
        </p>
        <div className={marketingClassNames('aboutSteps')}>
          {[
            [FileText, '작성'],
            [CheckCheck, '검토'],
            [Users, '공유'],
            [Search, '발견'],
          ].map(([Icon, label]) => {
            const I = Icon as typeof FileText;
            return (
              <span key={String(label)}>
                <I size={22} />
                {String(label)}
              </span>
            );
          })}
        </div>
      </section>
      <nav
        className={marketingClassNames('aboutAnchorNav')}
        aria-label="소개 목차"
      >
        {stories.map(([id, n, , label]) => (
          <a href={'#' + id} key={id}>
            {n} {label}
          </a>
        ))}
      </nav>
      {stories.map(([id, n, title, label, body, src, caption, items]) => (
        <section
          className={marketingClassNames('aboutStory marketSection')}
          id={String(id)}
          key={String(id)}
          data-reveal
        >
          <div>
            <span className={marketingClassNames('marketEyebrow')}>
              {n} / {label}
            </span>
            <h2>{title}</h2>
            <p>{body}</p>
            <ul>
              {(items as string[]).map((t) => (
                <li key={t}>
                  <CheckCheck size={16} />
                  {t}
                </li>
              ))}
            </ul>
            <Link
              href="/preview/home"
              className={marketingClassNames('marketTextLink')}
            >
              제품 화면 둘러보기 <ArrowRight size={16} />
            </Link>
          </div>
          <ProductCapture src={String(src)} label={String(caption)} />
        </section>
      ))}
      <section
        className={marketingClassNames('aboutPrinciples marketSection')}
        data-reveal
      >
        <span className={marketingClassNames('marketEyebrow')}>
          OUR PRINCIPLES
        </span>
        <h2>
          작업은 명확하게.
          <br />
          함께하는 경험은 가볍게.
        </h2>
        <div>
          <article>
            <b>01 / 구조</b>
            <h3>반복은 양식으로</h3>
            <p>
              같은 설명을 되풀이하지 않도록, 팀의 좋은 업무 방식을 재사용합니다.
            </p>
          </article>
          <article>
            <b>02 / 맥락</b>
            <h3>의견은 문서 곁에</h3>
            <p>누가, 어떤 이유로 바꿨는지 문서의 흐름 안에서 확인합니다.</p>
          </article>
          <article>
            <b>03 / 연결</b>
            <h3>지식은 다음 행동으로</h3>
            <p>한 번 작성한 기록이 다음 팀원의 출발점이 되도록 연결합니다.</p>
          </article>
        </div>
      </section>
      <PublicCTA />
    </MarketingShell>
  );
}
