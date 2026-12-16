import { Button } from '@/components/ui';
export function CalendarLoadState({
  loading,
  loadError,
  retry,
}: {
  loading: boolean;
  loadError: string;
  retry: () => void;
}) {
  if (loadError)
    return (
      <div role="alert" className="p-3 text-sm text-destructive">
        {loadError}
        <Button variant="outline" size="sm" onClick={retry} className="ml-2">
          다시 시도
        </Button>
      </div>
    );
  if (loading)
    return (
      <p role="status" className="p-3 text-sm text-muted-foreground">
        일정을 불러오는 중…
      </p>
    );
  return null;
}
