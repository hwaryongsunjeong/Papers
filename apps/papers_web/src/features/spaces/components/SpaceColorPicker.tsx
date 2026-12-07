import { useId } from 'react';
import { Check } from 'lucide-react';
import { colors, type Color } from '@/features/spaces/model/spacePreview';
import '@/styles/space-appearance.css';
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
    <div className="spaceColorPicker">
      {showIcon && (
        <span
          className="spaceColorPreview"
          aria-hidden
          style={{ background: selected }}
        >
          {Array.from(name.trim() || '새 공간')
            .slice(0, 2)
            .join('')}
        </span>
      )}
      <fieldset disabled={disabled} aria-describedby={id + '-help'}>
        <legend>아이콘 색상</legend>
        <div className="spaceColorSwatches">
          {(Object.keys(colors) as Color[]).map((key) => (
            <label key={key} style={{ background: colors[key] }}>
              <input
                type="radio"
                name={id}
                aria-label={labels[key]}
                checked={selected.toLowerCase() === colors[key]}
                onChange={() => onChange(key)}
              />
              <Check size={16} aria-hidden />
            </label>
          ))}
        </div>
        <small id={id + '-help'}>
          {disabled
            ? '이미지를 삭제하면 아이콘 색상을 다시 선택할 수 있어요.'
            : '밝은 색으로 스페이스를 쉽게 구분해 보세요.'}
        </small>
      </fieldset>
    </div>
  );
}
