import { marketingClassNames } from '@/features/marketing/components/marketingStyles';
import { useId } from 'react';
import { Check } from 'lucide-react';
import { colors, type Color } from '@/features/spaces/utils/spacePreview';
const labels: Record<Color, string> = {
  차콜: '안개',
  버건디: '로즈',
  청회색: '하늘',
  갈색: '모래',
  녹색: '세이지',
  보라: '라벤더',
};
export function SpaceColorPicker({
  name,
  color,
  onChange,
  showIcon = true,
  disabled = false,
}: {
  showIcon?: boolean;
  disabled?: boolean;
  name: string;
  color: string;
  onChange: (color: Color) => void;
}) {
  const id = useId();
  const selected = color in colors ? colors[color as Color] : color;
  return (
    <div data-space-color-picker className={'flex min-w-0 items-center gap-5'}>
      {showIcon && (
        <span
          className={
            'grid size-14 flex-none place-items-center rounded-2xl text-[16px] font-bold text-[#303036]'
          }
          aria-hidden
          style={{ background: selected }}
        >
          {Array.from(name.trim() || '새 공간')
            .slice(0, 2)
            .join('')}
        </span>
      )}
      <fieldset
        disabled={disabled}
        aria-describedby={id + '-help'}
        className={marketingClassNames('group m-0 min-w-0 border-0 p-0')}
      >
        <legend className={'mb-3 p-0 text-[13px] font-semibold'}>
          아이콘 색상
        </legend>
        <div className={'flex flex-wrap gap-3 group-disabled:opacity-35'}>
          {(Object.keys(colors) as Color[]).map((key) => (
            <label
              key={key}
              style={{ background: colors[key] }}
              className={
                'relative grid size-8 flex-none cursor-pointer place-items-center rounded-full group-disabled:cursor-not-allowed has-checked:outline-2 has-checked:outline-offset-3 has-checked:outline-primary has-focus-visible:shadow-[0_0_0_6px_#7a1f2e30]'
              }
            >
              <input
                type="radio"
                className={
                  'peer absolute inset-0 m-0 size-full cursor-[inherit] opacity-0'
                }
                name={id}
                aria-label={labels[key]}
                checked={selected.toLowerCase() === colors[key]}
                onChange={() => onChange(key)}
              />
              <Check
                size={16}
                aria-hidden
                className={
                  'pointer-events-none text-[#303036] opacity-0 peer-checked:opacity-100'
                }
              />
            </label>
          ))}
        </div>
        <small
          id={id + '-help'}
          className={
            'mt-3 block text-[11px] leading-[1.6] text-muted-foreground'
          }
        >
          {disabled
            ? '이미지를 삭제하면 아이콘 색상을 다시 선택할 수 있어요.'
            : '밝은 색으로 스페이스를 쉽게 구분해 보세요.'}
        </small>
      </fieldset>
    </div>
  );
}
