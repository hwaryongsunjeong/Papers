'use client';

export type Turn = {
  text: string;
  result: 'pending' | 'done' | 'short' | 'error';
};
