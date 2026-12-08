'use client';

import { readRaw } from '@/store/preview-store';

import { sampleIds } from '@/features/home/__fixtures__/sample';

import { readSpace } from '@/features/spaces/utils/spacePreview';
import { customTemplateSearchEntries } from '@/features/catalog/utils/customTemplateSearch';

export function customLibrarySnapshot() {
  const localName = readSpace()?.name ?? null;
  const spaces = localName === null ? sampleIds : [...sampleIds, 'local'];
  return JSON.stringify({
    localName,
    templates: customTemplateSearchEntries(spaces, (key) => readRaw(key)),
  });
}
