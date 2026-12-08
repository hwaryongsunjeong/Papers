import { Search } from 'lucide-react';
import { Input, OptionSelect } from '@/components/ui';
import { fullNames, type BoardFiltersValue } from '../utils/board';
export function BoardFilters({
  value,
  onChange,
  preview,
  types,
  authors,
}: {
  value: BoardFiltersValue;
  onChange: (key: keyof BoardFiltersValue, value: string) => void;
  preview: boolean;
  types: string[];
  authors: string[];
}) {
  const options = (label: string, values: string[]) =>
    values.map((v) => ({
      value: v,
      label: label + '  ' + (label === '작성자' ? fullNames[v] || v : v),
    }));
  return (
    <div className="mt-[-60px] mr-0 mb-[26px] ml-[140px] flex shrink-0 flex-wrap justify-end gap-2 max-[1501px]:mt-4 max-[1501px]:mb-6 max-[1501px]:ml-0 max-narrow:gap-[5px]">
      {preview && (
        <OptionSelect
          surface="workspace"
          label="우선순위"
          value={value.priority}
          onChange={(v) => onChange('priority', v)}
          options={options('우선순위', ['전체', '높음', '보통', '낮음'])}
        />
      )}
      <OptionSelect
        surface="workspace"
        label="유형"
        value={value.type}
        onChange={(v) => onChange('type', v)}
        options={options('유형', types)}
      />
      <OptionSelect
        surface="workspace"
        label="작성자"
        value={value.author}
        onChange={(v) => onChange('author', v)}
        options={options('작성자', authors)}
      />
      <OptionSelect
        surface="workspace"
        label="수정일"
        value={value.date}
        onChange={(v) => onChange('date', v)}
        options={options('수정일', ['전체', '이번 주', '오늘'])}
      />
      <label className="flex w-[280px] items-center gap-2.5 rounded-xl border border-solid border-border pl-3.5 text-muted-foreground focus-within:border-[#a6858d] focus-within:shadow-[0_0_0_2px_#7a1f2e12] max-narrow:w-full">
        <Search size={16} />
        <Input
          type="search"
          aria-label="보드 문서 검색"
          placeholder="제목·작성자 검색"
          value={value.query}
          onChange={(e) => onChange('query', e.target.value)}
          className="border-0 bg-transparent shadow-none focus-visible:ring-0"
        />
      </label>
    </div>
  );
}
