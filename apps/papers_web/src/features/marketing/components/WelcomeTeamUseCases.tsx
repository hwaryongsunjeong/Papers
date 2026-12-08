'use client';
import { marketingClassNames } from "@/features/marketing/components/marketingStyles";


import { FileText, Layers, BarChart3 } from 'lucide-react';

export function WelcomeTeamUseCases() { return (
<section className={marketingClassNames("marketSection teamUseCases")} data-reveal>
        <span className={marketingClassNames("marketEyebrow")}>EVERY TEAM HAS A STORY</span>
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
); }
