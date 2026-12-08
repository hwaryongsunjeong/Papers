'use client';

export const emptyPasswords = { current: '', password: '', confirmation: '' };
export const abbreviate = (name: string) =>
  Array.from(name.trim()).slice(0, 2).join('');
