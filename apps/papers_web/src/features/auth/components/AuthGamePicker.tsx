'use client';
import { authClassNames } from '@/features/auth/components/authStyles';

import { useState } from 'react';
import { X } from 'lucide-react';
import { Input } from '@/components/ui';

export type PreviewGame = { id: string; name: string };
const games: PreviewGame[] = [
  { id: 'preview:demo', name: '테트리스RPG' },
  { id: 'preview:block-puzzle', name: '블록퍼즐 모바일' },
  { id: 'preview:prototype', name: '신규 IP 프로토타입' },
];

export function AuthGamePicker({
  value,
  selected,
  onChange,
  onSelect,
  onBlur,
  invalid,
}: {
  value: string;
  selected: PreviewGame | null;
  onChange: (value: string) => void;
  onSelect: (value: PreviewGame | null) => void;
  onBlur: () => void;
  invalid: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const results = games.filter((game) =>
    game.name.toLocaleLowerCase().includes(value.trim().toLocaleLowerCase()),
  );
  const expanded = open && !!value.trim() && !/^https?:/i.test(value);
  const choose = (game: PreviewGame) => {
    onSelect(game);
    setOpen(false);
    requestAnimationFrame(() =>
      document.getElementById('steam-clear')?.focus(),
    );
  };
  if (selected)
    return (
      <div className={authClassNames('authGameSelected')}>
        <Input
          id="steam"
          value={selected.name}
          readOnly
          aria-describedby="steam-message"
        />
        <button
          id="steam-clear"
          type="button"
          aria-label="게임 선택 해제"
          onClick={() => {
            onSelect(null);
            onChange('');
            requestAnimationFrame(() =>
              document.getElementById('steam')?.focus(),
            );
          }}
        >
          <X size={16} aria-hidden />
        </button>
      </div>
    );
  return (
    <div
      className={authClassNames('authGamePicker')}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
          onBlur();
        }
      }}
    >
      <Input
        id="steam"
        value={value}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={expanded ? 'steam-options' : undefined}
        aria-activedescendant={
          expanded && results[active] ? 'steam-option-' + active : undefined
        }
        aria-invalid={invalid}
        aria-describedby="steam-message"
        placeholder="게임 이름 또는 Steam 상점 링크"
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          onChange(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            setOpen(false);
          }
          if (
            (event.key === 'ArrowDown' || event.key === 'ArrowUp') &&
            results.length
          ) {
            event.preventDefault();
            setOpen(true);
            setActive(
              (index) =>
                (index +
                  (event.key === 'ArrowDown' ? 1 : -1) +
                  results.length) %
                results.length,
            );
          }
          if (event.key === 'Enter' && expanded && results[active]) {
            event.preventDefault();
            choose(results[active]);
          }
        }}
      />
      {expanded && (
        <div className={authClassNames('authGameOptions')}>
          <small>화면 미리보기 게임 목록</small>
          <div id="steam-options" role="listbox" aria-label="게임 검색 결과">
            {results.map((game, index) => (
              <button
                type="button"
                role="option"
                id={'steam-option-' + index}
                aria-selected={index === active}
                tabIndex={-1}
                key={game.id}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => choose(game)}
              >
                {game.name}
              </button>
            ))}
          </div>
          {!results.length && (
            <p role="status">
              검색 결과가 없어요. Steam 상점 링크를 입력해도 돼요.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
