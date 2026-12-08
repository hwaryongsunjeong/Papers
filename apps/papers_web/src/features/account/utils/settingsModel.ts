import type { Space } from '@/lib/api/client';
export type Notifications = {
  documentStatus: boolean;
  reportArrival: boolean;
  comments: boolean;
};
export type Profile = {
  id: string;
  name: string;
  job: string;
  bio: string;
  focus: string;
  hours: string;
  timezone: string;
  avatar: string;
  notifications: Notifications;
};
export type SpaceSettings = Space & {
  description: string;
  avatar: string;
  report: { enabled: boolean; notify: boolean; language: 'all' | 'ko' | 'en' };
};
export { colors as spaceColors } from '@/features/spaces/model/spacePreview';
export function profileBody(p: Profile) {
  const { name, job, bio, focus, hours, timezone, avatar } = p;
  return { name, job, bio, focus, hours, timezone, avatar };
}
export function spaceBody(s: SpaceSettings) {
  const { name, description, avatar, color, gameId } = s;
  return { name, description, avatar, color, gameId };
}
export const emptyPasswords = { current: '', next: '', confirm: '' };
