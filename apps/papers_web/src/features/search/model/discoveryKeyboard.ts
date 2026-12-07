import type { KeyboardEvent } from 'react';

export function moveGroupFocus(event: KeyboardEvent<HTMLDivElement>) {
  if (
    ![
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Home',
      'End',
    ].includes(event.key)
  )
    return;
  const target =
    event.target instanceof Element ? event.target.closest('button') : null;
  if (!target) return;
  const buttons = Array.from(
    event.currentTarget.querySelectorAll<HTMLButtonElement>(
      'button:not(:disabled)',
    ),
  );
  const current = buttons.indexOf(target);
  if (current < 0 || !buttons.length) return;
  event.preventDefault();
  const index =
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? buttons.length - 1
        : (current +
            (['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1) +
            buttons.length) %
          buttons.length;
  buttons[index].focus();
}
