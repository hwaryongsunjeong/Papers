import Link from 'next/link';
import { MarketingShell } from '@/features/marketing/components/MarketingShell';
import '@/styles/marketing-pages.css';
export function PolicyPage({
  title,
  sections,
}: {
  title: string;
  sections: [string, string][];
}) {
  return (
    <MarketingShell>
      <header className="policyHero">
        <span className="marketEyebrow">PAPERS / LEGAL</span>
        <h1>{title}</h1>
        <p>최종 수정 2026년 12월 1일 · 검토용 초안</p>
      </header>
      <div className="policyLayout">
        <nav className="policyNav" aria-label="조항 목차">
          <b>CONTENTS</b>
          {sections.map(([heading], i) => (
            <a key={heading} href={'#clause-' + (i + 1)}>
              {heading}
            </a>
          ))}
        </nav>
        <article className="policyBody" data-policy={title}>
          <aside>
            현재 문서는 서비스 준비를 위한 검토용 예시입니다. 실제 이용에 적용할
            확정 정책은 출시 전에 별도로 안내합니다.
          </aside>
          <p>
            Papers를 이용하기 전에 아래 내용을 확인해 주세요. 궁금한 점은
            문의하기에서 남길 수 있습니다.
          </p>
          {sections.map(([heading, text], i) => (
            <section key={heading} id={'clause-' + (i + 1)}>
              <h2>{heading}</h2>
              <p>{text}</p>
            </section>
          ))}
          <Link href="/contact" className="policyEnd">
            정책 관련 문의하기 →
          </Link>
        </article>
      </div>
    </MarketingShell>
  );
}
