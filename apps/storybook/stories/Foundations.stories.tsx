import { useState } from 'react';
import {
  Bell,
  FileText,
  PanelLeft,
  Search,
  Check,
  LoaderCircle,
} from 'lucide-react';
import { Button, Input } from '@/components/ui';
const meta = { title: 'Papers/디자인 기준' };
export default meta;
const colors = [
  ['brand', '주요 동작'],
  ['brand-soft', '선택 영역'],
  ['surface-rail', '사이드바'],
  ['surface-muted', '보조 배경'],
  ['text-primary', '본문'],
  ['text-muted', '보조 글자'],
  ['approved-fg', '확정'],
  ['rejected-fg', '반려'],
];
export const Principles = {
  name: '색상과 타이포그래피',
  render: () => (
    <main className="catalog">
      <h1>색상과 타이포그래피</h1>
      <p>
        한 화면에서 가장 중요한 동작에 브랜드 색을 씁니다. 상태는 색과 글자를
        함께 표시합니다.
      </p>
      <div className="swatches">
        {colors.map(([token, text]) => (
          <div key={token}>
            <div
              style={{
                background: 'var(--pb-' + token + ')',
                height: 68,
                borderRadius: 10,
              }}
            />
            <b>{text}</b>
            <code>--pb-{token}</code>
          </div>
        ))}
      </div>
      <h2>읽는 순서</h2>
      {[
        ['32', '제목', '12월 학습 보고서'],
        ['22', '소제목', '과목별 학습 진도'],
        ['14', '본문', '지난주보다 두 개의 단원을 더 마쳤습니다.'],
        ['12', '보조 정보', '집계 기간 12월 1일 – 12월 7일'],
      ].map(([size, title, copy]) => (
        <section key={size} className="type-row">
          <code>
            {title} · --pb-font-{size}
          </code>
          <span style={{ fontSize: 'var(--pb-font-' + size + ')' }}>
            {copy}
          </span>
        </section>
      ))}
    </main>
  ),
};
export const Layout = {
  name: '간격과 아이콘',
  render: () => (
    <main className="catalog">
      <h1>간격과 아이콘</h1>
      <p>
        라벨과 설명은 가깝게, 다른 작업을 시작하는 지점은 여유 있게 나눕니다.
      </p>
      {[
        '아이콘과 짧은 라벨',
        '제목과 보조 설명',
        '같은 그룹의 입력 요소',
        '카드 안쪽 여백',
        '섹션 사이',
      ].map((title, i) => {
        const size = [4, 8, 12, 16, 24][i];
        return (
          <div key={title} className="type-row">
            <code>
              {size}px · {title}
            </code>
            <div style={{ display: 'flex', gap: size }}>
              <Button variant="outline">취소</Button>
              <Button>저장</Button>
            </div>
          </div>
        );
      })}
      <h2>업무 아이콘</h2>
      <p>
        아이콘만 보이는 버튼에는 접근 가능한 이름을 지정하고 키보드 포커스를
        표시합니다.
      </p>
      <div className="demo-row">
        {[PanelLeft, FileText, Search, Bell].map((Icon, i) => (
          <Button key={i} variant="outline">
            <Icon aria-hidden />
            {['메뉴', '문서', '검색', '알림'][i]}
          </Button>
        ))}
      </div>
    </main>
  ),
};
function States() {
  const [state, set] = useState('기본');
  const locked = ['비활성', '처리 중', '완료'].includes(state);
  return (
    <main className="catalog">
      <h1>검토 요청의 상태</h1>
      <p>
        아래에서 상태를 선택해 입력 제한과 안내 문구를 비교하세요. 실제 요청은
        전송하지 않습니다.
      </p>
      <div className="demo-row">
        {['기본', '비활성', '처리 중', '오류', '완료'].map((option) => (
          <Button
            key={option}
            aria-pressed={option === state}
            variant={option === state ? 'default' : 'outline'}
            onClick={() => set(option)}
          >
            {option}
          </Button>
        ))}
      </div>
      <div className="demo-stack ui-preview">
        <label htmlFor="title">문서 제목</label>
        <Input
          id="title"
          key={state}
          defaultValue={state === '오류' ? '' : '주간 학습 보고서'}
          aria-describedby="feedback"
          aria-invalid={state === '오류'}
          disabled={locked}
        />
        <span id="feedback" role="status">
          {state === '오류'
            ? '제목을 입력해 주세요.'
            : state === '비활성'
              ? '작성자만 요청할 수 있습니다.'
              : state === '완료'
                ? '팀장에게 검토를 요청했습니다.'
                : state === '처리 중'
                  ? '요청을 전송하고 있습니다.'
                  : '제목과 내용을 확인해 주세요.'}
        </span>
        <Button
          disabled={locked}
          onClick={() =>
            set(
              document.querySelector<HTMLInputElement>('#title')?.value.trim()
                ? '완료'
                : '오류',
            )
          }
        >
          {state === '처리 중' ? (
            <LoaderCircle />
          ) : state === '완료' ? (
            <Check />
          ) : null}
          {state === '완료'
            ? '요청 완료'
            : state === '처리 중'
              ? '전송 중'
              : '검토 요청'}
        </Button>
      </div>
    </main>
  );
}
export const Variants = {
  name: '기본·비활성·처리 중·오류·완료',
  render: States,
};
