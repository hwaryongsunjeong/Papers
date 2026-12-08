'use client';
import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { Disclosure } from '@/components/common/Disclosure';

import { Check, ArrowUpRight, Minus, ChevronDown } from 'lucide-react';
import { MarketingShell } from '@/features/marketing/components/MarketingShell';
import { plans, rows } from '@/features/marketing/utils/PricingSupport';
import type { PricingState } from '../hooks/usePricingState';
export function PricingPlans(model: PricingState) {
  const { annual, setAnnual } = model;
  return (
    <MarketingShell>
      <section className={marketingClassNames('pricingIntro')} data-reveal>
        <span className={marketingClassNames('marketEyebrow')}>
          ROOM TO GROW
        </span>
        <h1>
          지금의 팀에 맞게.
          <br />
          <em>다음의 팀을 생각하며.</em>
        </h1>
        <p>작게 시작하고, 함께 일하는 범위를 넓혀보세요.</p>
        <div
          className={marketingClassNames('billingSwitch')}
          aria-label="결제 주기"
        >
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
      <section
        className={marketingClassNames('pricingCards')}
        aria-label="요금제 비교"
        data-reveal
      >
        {plans.map((p, i) => (
          <article key={p.name} data-featured={i === 1}>
            {i === 1 && (
              <div className={marketingClassNames('planRecommend')}>
                팀의 성장을 위한 선택
              </div>
            )}
            <span className={marketingClassNames('marketEyebrow')}>
              {p.label}
            </span>
            <h2>{p.name}</h2>
            <p>{p.body}</p>
            <div
              className={marketingClassNames('planPrice')}
              aria-live="polite"
            >
              {p.price === null
                ? '맞춤 상담'
                : p.price === 0
                  ? '무료'
                  : '₩' + (annual ? p.price * 0.8 : p.price).toLocaleString()}
              <small>{p.price ? '/ 회사 · 월' : ''}</small>
            </div>
            <small className={marketingClassNames('planBilling')}>
              {p.price
                ? annual
                  ? '연 ₩2,784,000 · VAT 별도'
                  : '월간 결제 · VAT 별도'
                : '팀 규모에 맞춰 시작하세요'}
            </small>
            <button
              className={marketingClassNames(
                'marketButton ' + (i === 1 ? '' : 'planOutline'),
              )}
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
      <section
        className={marketingClassNames('planComparison marketSection')}
        data-reveal
      >
        <span className={marketingClassNames('marketEyebrow')}>
          THE DETAILS, AT A GLANCE
        </span>
        <h2>무엇이 포함되나요?</h2>
        <div className={marketingClassNames('planTableScroll')}>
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
        <p className={marketingClassNames('planNote')}>
          가격·제공량은 출시 전 예시이며 최종 이용 조건은 확정 후 안내합니다.
        </p>
      </section>
      <section
        className={marketingClassNames('pricingFAQ marketSection')}
        data-reveal
      >
        <div>
          <span className={marketingClassNames('marketEyebrow')}>
            A FEW GOOD QUESTIONS
          </span>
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
            <Disclosure
              key={q}
              title={
                <>
                  {q}
                  <ChevronDown size={18} />
                </>
              }
            >
              {a}
            </Disclosure>
          ))}
        </div>
      </section>
    </MarketingShell>
  );
}
