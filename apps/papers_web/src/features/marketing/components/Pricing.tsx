'use client';
import { useState } from 'react';
import { Check, ArrowUpRight, Minus, ChevronDown } from 'lucide-react';
import { MarketingShell } from '@/features/marketing/components/MarketingShell';
import '@/styles/marketing-pages.css';
const plans = [
  {
    name: 'Basic',
    label: '작은 팀의 첫 시작',
    price: 0,
    body: '문서 작업의 기본을 한곳에서.',
    features: [
      '스페이스 3개',
      '구성원 10명',
      '문서 작성·검토·공유',
      '기본 템플릿과 블록',
      '오목이 월 100회',
    ],
  },
  {
    name: 'Pro',
    label: '함께 커가는 팀',
    price: 290000,
    body: '더 많은 프로젝트와 팀의 흐름을.',
    features: [
      '스페이스 20개',
      '구성원 100명',
      'Basic의 모든 기능',
      '오목이 월 2,000회',
      '우선 지원 안내',
    ],
  },
  {
    name: 'Enterprise',
    label: '우리 조직에 맞게',
    price: null,
    body: '규모와 운영 방식에 맞는 도입 상담.',
    features: [
      '스페이스·구성원 수 협의',
      '조직별 도입 범위 협의',
      '보안·운영 요건 상담',
      '단계별 온보딩 계획',
      '지원 범위 협의',
    ],
  },
];
const rows = [
  ['스페이스', '3개', '20개', '협의'],
  ['구성원', '10명', '100명', '협의'],
  ['문서 에디터', true, true, true],
  ['템플릿·블록', true, true, true],
  ['검토 보드·댓글', true, true, true],
  ['오목이 사용량', '월 100회', '월 2,000회', '협의'],
  ['도입 지원', false, '가이드', '맞춤 상담'],
];
export function Pricing() {
  const [annual, setAnnual] = useState(false);
  return (
    <MarketingShell>
      <section className="pricingIntro" data-reveal>
        <span className="marketEyebrow">ROOM TO GROW</span>
        <h1>
          지금의 팀에 맞게.
          <br />
          <em>다음의 팀을 생각하며.</em>
        </h1>
        <p>작게 시작하고, 함께 일하는 범위를 넓혀보세요.</p>
        <div className="billingSwitch" aria-label="결제 주기">
          <button aria-pressed={!annual} onClick={() => setAnnual(false)}>
            월간
          </button>
          <button aria-pressed={annual} onClick={() => setAnnual(true)}>
            연간 <span>−20%</span>
          </button>
        </div>
        <small>
          출시 준비 중인 요금제 예시입니다. 현재 결제는 진행되지 않습니다.
        </small>
      </section>
      <section className="pricingCards" aria-label="요금제 비교" data-reveal>
        {plans.map((p, i) => (
          <article key={p.name} data-featured={i === 1}>
            {i === 1 && (
              <div className="planRecommend">팀의 성장을 위한 선택</div>
            )}
            <span className="marketEyebrow">{p.label}</span>
            <h2>{p.name}</h2>
            <p>{p.body}</p>
            <div className="planPrice" aria-live="polite">
              {p.price === null
                ? '맞춤 상담'
                : p.price === 0
                  ? '무료'
                  : '₩' + (annual ? p.price * 0.8 : p.price).toLocaleString()}
              <small>{p.price ? '/ 회사 · 월' : ''}</small>
            </div>
            <small className="planBilling">
              {p.price
                ? annual
                  ? '연 ₩2,784,000 · VAT 별도'
                  : '월간 결제 · VAT 별도'
                : '팀 규모에 맞춰 시작하세요'}
            </small>
            <button
              className={'marketButton ' + (i === 1 ? '' : 'planOutline')}
              onClick={() => window.alert('현재 준비중입니다.')}
            >
              {i === 0
                ? '무료로 시작하기'
                : i === 1
                  ? '결제하기'
                  : '도입 상담하기'}
              <ArrowUpRight size={16} />
            </button>
            <ul>
              {p.features.map((f) => (
                <li key={f}>
                  <Check size={16} />
                  {f}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>
      <section className="planComparison marketSection" data-reveal>
        <span className="marketEyebrow">THE DETAILS, AT A GLANCE</span>
        <h2>무엇이 포함되나요?</h2>
        <div className="planTableScroll">
          <table>
            <thead>
              <tr>
                <th>기능</th>
                {plans.map((p) => (
                  <th key={p.name}>{p.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, ...values]) => (
                <tr key={String(label)}>
                  <th>{label}</th>
                  {values.map((v, i) => (
                    <td key={i}>
                      {v === true ? (
                        <Check size={17} aria-label="포함" />
                      ) : v === false ? (
                        <Minus size={17} aria-label="미포함" />
                      ) : (
                        v
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="planNote">
          가격·제공량은 출시 전 예시이며 최종 이용 조건은 확정 후 안내합니다.
        </p>
      </section>
      <section className="pricingFAQ marketSection" data-reveal>
        <div>
          <span className="marketEyebrow">A FEW GOOD QUESTIONS</span>
          <h2>
            궁금한 점이
            <br />
            있으신가요?
          </h2>
          <p>팀에 맞는 시작을 함께 찾아요.</p>
        </div>
        <div>
          {[
            [
              '지금 결제할 수 있나요?',
              '아직 온라인 결제를 제공하지 않습니다. 결제하기를 누르면 준비 중 안내만 표시되고 비용이 청구되지 않습니다.',
            ],
            [
              '문서 양식은 직접 만들 수 있나요?',
              '기본 템플릿을 활용하거나 직접 작성한 양식을 저장해 재사용할 수 있습니다. 블록을 조합해 표·체크리스트·패널을 구성하세요.',
            ],
            [
              '게임 회사만 쓸 수 있나요?',
              '아니요. 회의록, 주간 보고, 프로젝트 기획, 검토 문서 등 어느 팀에서나 활용할 수 있습니다. 게임 연결은 선택 사항입니다.',
            ],
            [
              '연간 요금은 어떻게 계산하나요?',
              '현재 예시 요금은 월간 대비 20% 할인한 금액으로 표시합니다. 실제 청구는 진행하지 않습니다.',
            ],
            [
              '기존 문서는 어떻게 옮기나요?',
              '현재는 에디터에 내용을 직접 작성하거나 붙여 넣어 사용할 수 있습니다. 대량 이전과 외부 도구 연동 범위는 도입 전에 상담해 주세요.',
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <ChevronDown size={18} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </MarketingShell>
  );
}
