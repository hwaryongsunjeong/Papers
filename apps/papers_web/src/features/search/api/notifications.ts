import { api } from '@/lib/api/client';
export async function markNotifications(ids: string[], csrf: string) {
  for (const id of ids)
    await api('document', `/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
      csrf,
    });
}
