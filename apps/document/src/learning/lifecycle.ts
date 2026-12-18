export function lifecycle(removed: boolean, retiredAt?: string) {
  return removed ? 'removed' : retiredAt ? 'retired' : 'active';
}
