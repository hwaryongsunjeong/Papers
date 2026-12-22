import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './storybook-catalog.mjs';
test('두 웹 앱과 함께 내부 컴포넌트까지 색인한다', () => {
  const items = JSON.parse(
    readFileSync('stories/generated/index.json', 'utf8'),
  );
  assert.ok(items.some((x) => x.name === 'ServerDocumentConflict'));
  assert.ok(items.some((x) => x.name === 'ShellSidebar' && x.area === 'home'));
  assert.ok(items.some((x) => x.name === 'SiteHeader' && x.area === 'lms'));
  assert.ok(
    items.some(
      (x) => x.name === 'Reviews' && x.nested.includes('ReviewComposer'),
    ),
  );
});
