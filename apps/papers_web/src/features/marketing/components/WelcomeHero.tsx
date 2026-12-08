'use client';
import { marketingClassNames } from "@/features/marketing/components/marketingStyles";

import { Motion } from '@/components/common/Motion';
import Image from 'next/image';
import { logoMark } from '@/components/common/papersLogo';
import Link from 'next/link';
import { ArrowUpRight, ArrowRight, Check, FileText, MessageCircle } from 'lucide-react';

export function WelcomeHero() { return (
<section className={marketingClassNames("welcomeHero")}>
        <div className={marketingClassNames("welcomeCopy")} data-reveal>
          <span className={marketingClassNames("marketEyebrow")}>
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
          <div className={marketingClassNames("marketActions")}>
            <Link href="/signup" className={marketingClassNames("marketButton")}>
              우리 팀 시작하기 <ArrowUpRight size={18} />
            </Link>
            <Link href="/about" className={marketingClassNames("marketTextLink")}>
              어떤 서비스인가요? <ArrowRight size={16} />
            </Link>
          </div>
          <small className={marketingClassNames("heroFootnote")}>
            보고서 · 팀 위키 · 프로젝트 문서 · 유저 반응
          </small>
        </div>
        <div
          className={marketingClassNames("paperScene")}
          aria-label="문서 작성과 검토 과정을 보여주는 예시"
          data-reveal
        >
          <div className={marketingClassNames("paperOrbit")} />
          <div className={marketingClassNames("sceneLabel")}>
            IDEAS IN FLIGHT <span>01 — 04</span>
          </div>
          <div className={marketingClassNames("heroPaper")}>
            <div className={marketingClassNames("paperTop")}>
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
            <div className={marketingClassNames("paperRule")} />
            <h3>01 / 이번 주에 만든 변화</h3>
            <div className={marketingClassNames("paperLines")}>
              <i />
              <i />
              <i />
            </div>
            <div className={marketingClassNames("paperMetrics")}>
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
            <div className={marketingClassNames("paperChecklist")}>
              <Check size={14} /> 팀의 피드백을 반영했어요
            </div>
            <div className={marketingClassNames("paperSign")}>
              <span>이</span>
              <span>정</span>
              <span>안</span>
              <small>함께 만드는 더 나은 문서</small>
            </div>
          </div>
          <Motion preset="comment"><div className={marketingClassNames("sceneComment")}>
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
          </div></Motion>
          <Motion preset="approved"><div className={marketingClassNames("sceneApproved")}>
            <Check size={16} /> 검토 완료. 다음 단계로!
          </div></Motion>
          <Motion preset="bird"><Image {...logoMark} className={marketingClassNames("sceneBird")} alt="" /></Motion>
        </div>
      </section>
); }
