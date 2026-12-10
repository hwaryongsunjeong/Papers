import type { z } from 'zod';
import type {
  notificationsSchema,
  profileSchema,
  spaceSettingsSchema,
} from '../schemas/settings';
export type Notifications = z.infer<typeof notificationsSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type SpaceSettings = z.infer<typeof spaceSettingsSchema>;
export { colors as spaceColors } from '@/features/spaces/utils/spacePreview';
export function profileBody(p: Profile) {
  const { name, job, bio, focus, hours, timezone, avatar } = p;
  return { name, job, bio, focus, hours, timezone, avatar };
}
export function spaceBody(s: SpaceSettings) {
  const { name, description, avatar, color, gameId } = s;
  return { name, description, avatar, color, gameId };
}
export const emptyPasswords = { current: '', next: '', confirm: '' };
