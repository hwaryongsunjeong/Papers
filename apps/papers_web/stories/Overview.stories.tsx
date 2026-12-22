import { Directory } from './Directory';
import { examples } from './Examples';
const meta = { title: 'Papers' };
export default meta;
export const Gallery = {
  name: '한눈에 보기',
  render: () => (
    <main className="catalog">
      <strong style={{ color: 'var(--pb-brand)' }}>Papers / UI</strong>
      <h1>컴포넌트 라이브러리</h1>
      <Directory />
      <h2>공용 UI</h2>
      <p>
        컴포넌트 {Object.keys(examples).length}종 · 실제 화면과 같은 디자인
        토큰을 사용합니다. 각 항목을 직접 조작해 보세요.
      </p>
      <div className="catalog-grid">
        {Object.entries(examples).map(([name, Demo], i) => (
          <section key={name}>
            <small>{String(i + 1).padStart(2, '0')}</small>
            <h2>{name}</h2>
            <code>
              ui/{name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()}.tsx
            </code>
            <Demo />
          </section>
        ))}
      </div>
    </main>
  ),
};
