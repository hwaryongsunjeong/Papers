export const demoModels = [
  'Atlas · Balanced',
  'Nova · Reasoning',
  'Lumen · Fast',
  'Orbit · Creative',
  'Cedar · Compact',
];

export function validCsvFiles(files: Pick<File, 'name' | 'size'>[]) {
  return (
    files.length === 1 && /\.csv$/i.test(files[0].name) && files[0].size > 0
  );
}
