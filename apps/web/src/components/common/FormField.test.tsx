import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { FormField } from '@/components/common/FormField';
it('입력 오류를 도움말 대신 연결 가능한 메시지로 표시한다', () => {
  const html = renderToStaticMarkup(
    <FormField id="email" label="이메일" help="도움말" error="입력 오류">
      <input id="email" aria-describedby="email-message" />
    </FormField>,
  );
  expect(html).toContain('id="email-message"');
  expect(html).toContain('role="alert"');
  expect(html).toContain('입력 오류');
  expect(html).not.toContain('도움말');
});
