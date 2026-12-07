'use client';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  FileText,
  MessageCircle,
  Sparkles,
  Columns3,
  Search,
  Layers,
  BarChart3,
} from 'lucide-react';
import {
  MarketingShell,
  ProductCapture,
  PublicCTA,
} from '@/features/marketing/components/MarketingShell';
export function Welcome() {
  return (
    <MarketingShell>
      <section className="welcomeHero">
        <div className="welcomeCopy" data-reveal>
          <span className="marketEyebrow">
            <i /> A LITTLE PAPER. A BIG NEXT STEP.
          </span>
          <h1>
            생각을 쓰고.
            <br />
            함께 다듬고.
            <br />
            <em>다음으로 날리다.</em>
          </h1>
          <p>
            문서 작성부터 검토, 팀의 지식까지.
            <br />
            흩어져 있던 업무가 Papers에서 이어집니다.
          </p>
          <div className="marketActions">
            <Link href="/signup" className="marketButton">
              우리 팀 시작하기 <ArrowUpRight size={18} />
            </Link>
            <Link href="/about" className="marketTextLink">
              어떤 서비스인가요? <ArrowRight size={16} />
            </Link>
          </div>
          <small className="heroFootnote">
            보고서 · 팀 위키 · 프로젝트 문서 · 유저 반응
          </small>
        </div>
        <div
          className="paperScene"
          aria-label="문서 작성과 검토 과정을 보여주는 예시"
          data-reveal
        >
          <div className="paperOrbit" />
          <div className="sceneLabel">
            IDEAS IN FLIGHT <span>01 — 04</span>
          </div>
          <div className="heroPaper">
            <div className="paperTop">
              <FileText size={20} />
              <span>WEEKLY REPORT</span>
              <b>초안</b>
            </div>
            <h2>
              이번 주의 작은 진전이
              <br />
              다음 주의 큰 변화로.
            </h2>
            <p>라이브 운영팀 · 12월 첫째 주</p>
            <div className="paperRule" />
            <h3>01 / 이번 주에 만든 변화</h3>
            <div className="paperLines">
              <i />
              <i />
              <i />
            </div>
            <div className="paperMetrics">
              <span>
                <small>완료한 작업</small>
                <strong>
                  12 <em>개</em>
                </strong>
              </span>
              <span>
                <small>함께한 사람</small>
                <strong>
                  04 <em>명</em>
                </strong>
              </span>
            </div>
            <div className="paperChecklist">
              <Check size={14} /> 팀의 피드백을 반영했어요
            </div>
            <div className="paperSign">
              <span>이</span>
              <span>정</span>
              <span>안</span>
              <small>함께 만드는 더 나은 문서</small>
            </div>
          </div>
          <div className="sceneComment">
            <span>정</span>
            <div>
              <b>정하린 · 리뷰어</b>
              <p>
                수치의 근거까지 좋아요.
                <br />
                다음 실행으로 이어가 볼까요?
              </p>
            </div>
            <MessageCircle size={17} />
          </div>
          <div className="sceneApproved">
            <Check size={16} /> 검토 완료. 다음 단계로!
          </div>
          <Image
            width={320}
            height={320}
            className="sceneBird"
            src="/images/bird-emblem.webp"
            alt=""
          />
        </div>
      </section>
      <div className="marketWorkflow" aria-label="문서 작업 흐름">
        {[
          'WRITE / 작성',
          'REVIEW / 검토',
          'SHARE / 전달',
          'DISCOVER / 발견',
        ].map((text, i) => (
          <span key={text}>
            <small>0{i + 1}</small>
            {text}
            <ArrowRight size={17} />
          </span>
        ))}
      </div>
      <section className="marketSection" data-reveal>
        <div className="sectionIntro">
          <span className="marketEyebrow">LESS SCATTER. MORE TOGETHER.</span>
          <h2>
            문서는 쌓이는 게 아니라,
            <br />
            팀의 다음 행동이 되어야 하니까.
          </h2>
          <p>
            어떤 양식으로 쓸지, 누구에게 검토받을지,
            <br />
            최종본은 어디 있는지. 한 공간에서 연결하세요.
          </p>
        </div>
        <div className="marketBento">
          <article className="featureWide">
            <div>
              <span className="featureIcon">
                <Columns3 />
              </span>
              <h3>진행 상황이 보이는 문서</h3>
              <p>
                작성 → 검토대기 → 확정 → 반려.
                <br />
                카드 하나에서 다음 할 일을 알 수 있어요.
              </p>
              <Link href="/about#review">
                검토 흐름 살펴보기 <ArrowUpRight size={16} />
              </Link>
            </div>
            <ProductCapture
              src="/images/product/board.jpg"
              label="문서 칸반 보드"
            />
          </article>
          <article className="featureWarm">
            <Layers />
            <h3>
              빈 페이지 대신,
              <br />잘 맞는 시작점.
            </h3>
            <p>
              표, 체크리스트, 이미지까지.
              <br />
              업무에 맞는 템플릿과 재사용 블록.
            </p>
            <div className="miniForms">
              {['주간 보고', '출시 체크리스트', '장애 회고'].map((t) => (
                <div key={t}>
                  <FileText />
                  <strong>{t}</strong>
                  <i />
                  <i />
                  <i />
                </div>
              ))}
            </div>
          </article>
          <article className="featureDark">
            <Sparkles />
            <h3>
              오목이와 함께
              <br />
              팀의 맥락을 찾으세요.
            </h3>
            <p>
              질문에서 문서로, 문서에서 다음 초안으로.
              <br />
              근거를 함께 살피는 AI 협업 경험.
            </p>
            <div className="miniChat">
              <span>지난 업데이트의 주요 이슈는?</span>
              <p>
                <Search size={16} /> 관련 문서를 함께 찾아볼게요.
              </p>
            </div>
            <small>AI 답변은 검토가 필요하며 현재 화면은 미리보기예요.</small>
          </article>
        </div>
      </section>
      <section className="marketSection marketStory" data-reveal>
        <div>
          <span className="marketEyebrow">BUILT AROUND YOUR TEAM</span>
          <h2>
            같은 공간에서.
            <br />
            각자의 역할로.
          </h2>
          <p>
            프로젝트별 스페이스에 문서와 사람을 모으세요. 작성자는 내용을
            채우고, 리뷰어는 방향을 확인하고, 참조자는 필요한 맥락을 받아봅니다.
          </p>
          <Link href="/about" className="marketTextLink">
            Papers 더 알아보기 <ArrowRight size={16} />
          </Link>
        </div>
        <ProductCapture src="/images/product/home.jpg" label="스페이스 홈" />
      </section>
      <section className="marketSection teamUseCases" data-reveal>
        <span className="marketEyebrow">EVERY TEAM HAS A STORY</span>
        <h2>
          팀은 달라도,
          <br />
          좋은 협업의 방향은 같아요.
        </h2>
        <div>
          {[
            [
              FileText,
              '기획·프로덕트',
              '요구사항, 결정 기록, 주간 보고를 한 흐름으로.',
            ],
            [
              Layers,
              '개발·QA',
              '출시 체크리스트와 장애 회고를 재사용 가능한 지식으로.',
            ],
            [
              BarChart3,
              '라이브 운영',
              '유저의 목소리와 운영 보고서를 다음 개선의 근거로.',
            ],
          ].map(([Icon, title, body]) => {
            const I = Icon as typeof FileText;
            return (
              <article key={String(title)}>
                <I />
                <h3>{String(title)}</h3>
                <p>{String(body)}</p>
              </article>
            );
          })}
        </div>
      </section>
      <PublicCTA />
    </MarketingShell>
  );
}
