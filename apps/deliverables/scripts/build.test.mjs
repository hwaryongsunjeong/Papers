import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "./build.mjs";

test("산출물에 계약과 공개 디자인 시스템 링크를 포함한다", () => {
  const html = readFileSync(
    new URL("../dist/index.html", import.meta.url),
    "utf8",
  );
  assert.ok(html.includes("https://storybook.paperbird.cloud/"));
  assert.ok(html.includes("/v2/reports/jobs"));
  for (const token of ["{{setup}}", "{{demo}}", "<!--APP-->", "LOGO_DATA"])
    assert.equal(html.includes(token), false, token);
});
