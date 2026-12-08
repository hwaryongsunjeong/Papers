'use client';
import { marketingClassNames } from "@/features/marketing/components/marketingStyles";


import Link from 'next/link';
import { ArrowUpRight, FileText, Sparkles, Columns3, Search, Layers } from 'lucide-react';
import { ProductCapture } from '@/features/marketing/components/MarketingShell';
export function WelcomeFeatures() { return (
<section className={marketingClassNames("marketSection")} data-reveal>
        <div className={marketingClassNames("sectionIntro")}>
          <span className={marketingClassNames("marketEyebrow")}>LESS SCATTER. MORE TOGETHER.</span>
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
        <div className={marketingClassNames("marketBento")}>
          <article className={marketingClassNames("featureWide")}>
            <div>
              <span className={marketingClassNames("featureIcon")}>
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
          <article className={marketingClassNames("featureWarm")}>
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
            <div className={marketingClassNames("miniForms")}>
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
          <article className={marketingClassNames("featureDark")}>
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
            <div className={marketingClassNames("miniChat")}>
              <span>지난 업데이트의 주요 이슈는?</span>
              <p>
                <Search size={16} /> 관련 문서를 함께 찾아볼게요.
              </p>
            </div>
            <small>AI 답변은 검토가 필요하며 현재 화면은 미리보기예요.</small>
          </article>
        </div>
      </section>
); }
