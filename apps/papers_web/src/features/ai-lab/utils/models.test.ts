import { expect, it } from 'vitest';
import { validCsvFiles } from './models';
it('accepts one nonempty CSV and rejects ambiguous inputs', () => {
  expect(validCsvFiles([{ name: 'prompts.CSV', size: 12 }])).toBe(true);
  expect(validCsvFiles([{ name: 'prompts.csv.exe', size: 12 }])).toBe(false);
  expect(validCsvFiles([{ name: 'prompts.csv', size: 0 }])).toBe(false);
  expect(validCsvFiles([])).toBe(false);
  expect(
    validCsvFiles([
      { name: 'a.csv', size: 1 },
      { name: 'b.csv', size: 1 },
    ]),
  ).toBe(false);
});
