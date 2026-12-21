import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ReviewBreakdown } from './ReviewBreakdown';

const analysis = {
  positive: 0,
  negative: 0,
  neutral: 0,
  completed: 0,
  pending: 2,
  failed: 1,
};
it('does not project unfinished reviews onto sentiment or aspect counts', () => {
  const html = renderToStaticMarkup(
    <ReviewBreakdown
      reviews={{ analysis, rating_distribution: [], aspects: [] }}
    />,
  );
  expect(html).toContain('대기 2건');
  expect(html).toContain('실패 1건');
  expect(html).not.toContain('긍정');
  expect(html).not.toContain('NaN');
});
it('keeps opposing mentions, historical keys and the 13 current aspects', () => {
  const html = renderToStaticMarkup(
    <ReviewBreakdown
      reviews={{
        analysis: { ...analysis, completed: 1, neutral: 1 },
        rating_distribution: [],
        aspects: [
          { aspect_key: 'pace', positive_reviews: 1, negative_reviews: 1 },
          { aspect_key: 'legacy', positive_reviews: 0, negative_reviews: 1 },
        ],
      }}
    />,
  );
  expect(html).toContain('중립 1건');
  expect(html).toContain('진행 속도·분량');
  expect(html).toContain('legacy');
  expect(html.match(/class="sr-only">긍정/g)).toHaveLength(14);
});
