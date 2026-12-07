import { useEffect } from 'react';
import { useStored } from '@/features/workspace/model/useStored';

export function useReadReports(space: string, openedId?: string) {
  const [read, persist] = useStored<string[]>(space + '/read-reports', []);
  useEffect(() => {
    if (openedId && !read.includes(openedId))
      persist((current) =>
        current.includes(openedId) ? current : [...current, openedId],
      );
  }, [openedId, read, persist]);
  return read;
}
