import { useState } from 'react';
import { BarChart, Bar, XAxis } from 'recharts';
import * as U from '@/components/ui';
import { ColorField } from '@/components/ui/color-field';

function Options() {
  const [value, setValue] = useState('review');
  return (
    <U.OptionSelect
      value={value}
      onChange={setValue}
      label="문서 상태"
      options={[
        { value: 'review', label: '검토 중' },
        { value: 'approved', label: '확정' },
      ]}
    />
  );
}
function Colors() {
  const [color, setColor] = useState('#7a1f2e');
  return <ColorField value={color} onChange={setColor} />;
}
function Pages() {
  const [page, setPage] = useState(1);
  return <U.Pagination page={page} pages={5} onChange={setPage} />;
}
function Menu() {
  const [sort, setSort] = useState('최신순');
  return (
    <U.DropdownMenu>
      <U.DropdownMenuTrigger asChild>
        <U.Button variant="outline">{sort} ↓</U.Button>
      </U.DropdownMenuTrigger>
      <U.DropdownMenuContent>
        {['최신순', '제목순'].map((s) => (
          <U.DropdownMenuItem key={s} onSelect={() => setSort(s)}>
            {s}
          </U.DropdownMenuItem>
        ))}
      </U.DropdownMenuContent>
    </U.DropdownMenu>
  );
}
export const examples = {
  Button: () => (
    <div className="demo-row">
      <U.Button>저장</U.Button>
      <U.Button variant="outline">취소</U.Button>
      <U.Button variant="destructive">삭제</U.Button>
      <U.Button disabled>저장 중</U.Button>
    </div>
  ),
  Input: () => (
    <div className="demo-stack">
      <U.Input aria-label="제목" placeholder="보고서 제목" />
      <U.Input aria-label="제목 오류" aria-invalid defaultValue="중복된 제목" />
      <U.Input aria-label="잠긴 제목" disabled value="확정 문서" />
    </div>
  ),
  Textarea: () => (
    <U.Textarea
      aria-label="반려 사유"
      placeholder="수정할 내용을 작성해 주세요"
    />
  ),
  FormSelect: () => (
    <U.FormSelect aria-label="담당 부서" defaultValue="service">
      <option value="service">서비스팀</option>
      <option value="lab">LAB팀</option>
    </U.FormSelect>
  ),
  OptionSelect: Options,
  ColorField: Colors,
  Checkbox: () => (
    <label className="demo-row">
      <U.Checkbox defaultChecked />내 문서만 보기
    </label>
  ),
  Switch: () => (
    <label className="demo-row">
      <U.Switch defaultChecked />
      댓글 알림 받기
    </label>
  ),
  Slider: () => <U.Slider aria-label="확대 비율" defaultValue={[60]} />,
  Avatar: () => (
    <U.Avatar>
      <U.AvatarFallback>김</U.AvatarFallback>
    </U.Avatar>
  ),
  Badge: () => (
    <div className="demo-row">
      <U.Badge variant="secondary">검토 중</U.Badge>
      <U.Badge>확정</U.Badge>
      <U.Badge variant="destructive">반려</U.Badge>
    </div>
  ),
  Card: () => (
    <U.Card>
      <U.CardHeader>
        <U.CardTitle>학습 현황 보고서</U.CardTitle>
        <U.CardDescription>서비스팀 · 최근 7일</U.CardDescription>
      </U.CardHeader>
      <U.CardContent>과제 8개 중 6개를 완료했습니다.</U.CardContent>
    </U.Card>
  ),
  Chart: () => (
    <U.ChartContainer
      config={{ count: { label: '학습 횟수', color: '#7a1f2e' } }}
      className="h-40 w-full"
    >
      <BarChart
        data={['월', '화', '수', '목', '금'].map((day, i) => ({
          day,
          count: [3, 6, 2, 5, 8][i],
        }))}
      >
        <XAxis dataKey="day" />
        <Bar dataKey="count" fill="var(--color-count)" radius={[4, 4, 0, 0]} />
        <U.ChartTooltip content={<U.ChartTooltipContent />} />
      </BarChart>
    </U.ChartContainer>
  ),
  Separator: () => (
    <div className="demo-stack">
      본문
      <U.Separator />
      댓글 2개
    </div>
  ),
  Tabs: () => (
    <U.Tabs defaultValue="all">
      <U.TabsList>
        <U.TabsTrigger value="all">전체</U.TabsTrigger>
        <U.TabsTrigger value="mine">내 문서</U.TabsTrigger>
      </U.TabsList>
      <U.TabsContent value="all">팀 문서 12건</U.TabsContent>
      <U.TabsContent value="mine">작성한 문서 3건</U.TabsContent>
    </U.Tabs>
  ),
  Pagination: Pages,
  ScrollArea: () => (
    <U.ScrollArea className="h-28">
      {Array.from({ length: 10 }, (_, i) => (
        <div className="p-2" key={i}>
          주간 보고서 · {10 - i}주차
        </div>
      ))}
    </U.ScrollArea>
  ),
  Dialog: () => (
    <U.Dialog>
      <U.DialogTrigger asChild>
        <U.Button>검토 요청</U.Button>
      </U.DialogTrigger>
      <U.DialogContent>
        <U.DialogHeader>
          <U.DialogTitle>검토를 요청할까요?</U.DialogTitle>
          <U.DialogDescription>
            미리보기에서는 실제 요청이 전송되지 않습니다.
          </U.DialogDescription>
        </U.DialogHeader>
        <U.DialogFooter>
          <U.DialogClose asChild>
            <U.Button>닫기</U.Button>
          </U.DialogClose>
        </U.DialogFooter>
      </U.DialogContent>
    </U.Dialog>
  ),
  DropdownMenu: Menu,
  Popover: () => (
    <U.Popover>
      <U.PopoverTrigger asChild>
        <U.Button variant="outline">수신 정보</U.Button>
      </U.PopoverTrigger>
      <U.PopoverContent>수신 동의 확인 · p***@example.invalid</U.PopoverContent>
    </U.Popover>
  ),
  Tooltip: () => (
    <U.Tooltip>
      <U.TooltipTrigger asChild>
        <U.Button variant="outline">도움말</U.Button>
      </U.TooltipTrigger>
      <U.TooltipContent>
        확정된 학부모 보고서만 발송할 수 있습니다.
      </U.TooltipContent>
    </U.Tooltip>
  ),
};
