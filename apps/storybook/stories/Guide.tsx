/// <reference types="vite/client" />
import type { ComponentType } from 'react';
const notes: Record<string, [string, string]> = {
  AppFrameShell: [
    '기본 업무 화면',
    '왼쪽 메뉴, 본문, 오른쪽 도구를 조합합니다. 좁은 화면에서는 모바일 메뉴로 이동합니다.',
  ],
  ShellSidebar: [
    '메인 사이드바',
    '역할에 따라 이동할 수 있는 메뉴를 구분합니다. 접은 상태에서도 현재 위치와 메뉴 이름을 확인할 수 있어야 합니다.',
  ],
  SidebarNavGroup: [
    '하위 메뉴',
    '상위 항목을 펼쳐 하위 경로를 선택합니다. 현재 화면을 포함하는 그룹을 열어 둡니다.',
  ],
  ShellMobileMenu: [
    '모바일 메뉴',
    '사이드바를 표시할 공간이 부족할 때 메뉴를 엽니다.',
  ],
  ShellProfileMenu: [
    '내 프로필 메뉴',
    '현재 접속한 직원과 계정 관련 동작을 표시합니다.',
  ],
  ShellTools: ['빠른 도구', '화면을 벗어나지 않고 업무 도구를 엽니다.'],
  ToolPanelHeader: [
    '도구 패널 헤더',
    '패널 제목 옆에 보조 정보와 닫기 동작을 배치합니다.',
  ],
  ConnectedWorkspaceSidebar: [
    '스페이스 사이드바',
    '스페이스 설정과 페이지 현황을 탐색합니다.',
  ],
  ConnectedDocumentSidebar: [
    '문서 사이드바',
    '열린 문서의 보조 정보를 본문과 나란히 확인합니다.',
  ],
  ServerDocumentSidebar: [
    '문서 이력과 댓글',
    '검토 이력과 의견을 열람합니다. 작성자와 시각을 본문에서 구분합니다.',
  ],
  EditorSidebar: [
    '편집기 사이드바',
    '본문 편집 중 문서의 부가 정보를 확인합니다.',
  ],
  WorkNoteSidebar: [
    '업무 노트 목차',
    '긴 노트의 소제목을 따라 원하는 위치로 이동합니다.',
  ],
  DocumentViewHeader: [
    '문서 상세 헤더',
    '문서 제목, 작성자와 검토 상태를 확인합니다. 긴 제목이 동작 버튼을 밀어내지 않도록 합니다.',
  ],
  DocumentReadHeader: [
    '문서 읽기 헤더',
    '읽기 화면에서 문서 위치와 제목을 안내합니다.',
  ],
  DashboardHeader: [
    '학습 로그 헤더',
    '조회 상태를 보여주고 CSV 저장과 보고서 생성을 시작합니다. 데이터 로딩 중에는 중복 요청을 막습니다.',
  ],
  SiteHeader: [
    '미니 LMS 헤더',
    '강좌 탐색과 내 학습 화면을 전환하고 시연 학습자를 확인합니다.',
  ],
  LearnSidebar: [
    '강의 목차',
    '단원과 수업별 완료 상태를 표시합니다. 선택한 수업과 완료한 수업을 구분합니다.',
  ],
  CompanyBoardHeader: [
    '회사 보드 헤더',
    '조직의 보드 제목과 주요 작업을 한 줄에 배치합니다.',
  ],
  NotificationToolPanel: [
    '알림 패널',
    '읽지 않은 알림 수와 최근 알림을 확인하고 읽음 상태를 변경합니다.',
  ],
  DocumentReviewDialog: [
    '문서 검토',
    '확정하거나 사유와 함께 반려합니다. 반려 사유는 작성자가 다음 작업을 알 수 있게 적습니다.',
  ],
  UploadDocumentDialog: [
    '자료 업로드',
    '텍스트 파일을 선택해 원문을 확인한 뒤 일반 문서 또는 AI 초안으로 저장합니다.',
  ],
  UploadReportEditor: [
    'AI 초안 편집',
    '요약과 원문 인용을 대조하고 검토 요청 전에 내용을 수정합니다.',
  ],
  ParentReportDocument: [
    '학부모 보고서',
    '학생별 학습 현황을 보호자에게 전달할 양식으로 보여줍니다. PDF와 웹의 수치 및 단위를 대조합니다.',
  ],
  SummaryReportDocument: [
    '학습 로그 통합 보고서',
    '학습자별 진행 상황을 같은 집계 기간으로 비교합니다.',
  ],
  CourseReportDocument: [
    '강좌 분석 보고서',
    '강좌의 학습 현황과 개선 근거를 검토합니다.',
  ],
  LabReportDocument: [
    '모델 비교 보고서',
    '후보 모델의 평가 결과를 같은 기준으로 비교합니다.',
  ],
  OmokChatPanel: [
    '오목이 대화',
    '사내 문서에 대해 질문하고 답변과 근거를 확인합니다.',
  ],
  EmployeeDeleteDialog: [
    '직원 계정 삭제 확인',
    '삭제할 계정과 복구 가능 여부를 먼저 안내합니다.',
  ],
  Button: [
    '버튼',
    '화면의 주요 동작에는 기본 버튼을 한 개만 두고 삭제와 취소를 구분합니다.',
  ],
  Input: [
    '한 줄 입력',
    '제목처럼 짧은 값을 받습니다. 오류는 색상과 함께 수정 방법을 글로 안내합니다.',
  ],
  Textarea: [
    '여러 줄 입력',
    '반려 사유나 의견처럼 문장 단위로 작성할 때 사용합니다.',
  ],
  FormSelect: [
    '기본 선택 상자',
    '기본 폼에서 부서처럼 정해진 값 하나를 고릅니다.',
  ],
  OptionSelect: [
    '옵션 선택',
    '짧은 선택지 중 하나를 고르고 현재 값을 표시합니다.',
  ],
  ColorField: ['색상 입력', '색상 견본과 값으로 선택 결과를 함께 확인합니다.'],
  Checkbox: ['체크박스', '서로 독립적인 항목을 복수 선택합니다.'],
  Switch: ['스위치', '즉시 적용되는 켜기와 끄기 설정에 사용합니다.'],
  Slider: [
    '슬라이더',
    '연속된 값의 범위를 조절합니다. 최소·최대값과 단위를 함께 안내합니다.',
  ],
  Avatar: [
    '프로필 이미지',
    '사용자를 구분합니다. 이미지가 없으면 이름의 첫 글자로 대체합니다.',
  ],
  Badge: [
    '상태 배지',
    '짧은 상태를 표시합니다. 색상만으로 의미를 구분하지 않습니다.',
  ],
  Card: ['정보 카드', '제목과 설명, 관련 동작을 한 묶음으로 배치합니다.'],
  Chart: [
    '데이터 차트',
    '수치를 비교할 때 기간, 단위와 범례를 함께 표시합니다.',
  ],
  Separator: ['구분선', '여백만으로 경계를 식별하기 어려운 영역을 나눕니다.'],
  Tabs: [
    '탭',
    '한 화면에서 관련 콘텐츠를 전환합니다. 선택 표시와 키보드 포커스를 구분합니다.',
  ],
  Pagination: [
    '페이지 이동',
    '목록의 현재 위치를 표시하고 처음과 마지막 페이지의 이동을 제한합니다.',
  ],
  ScrollArea: [
    '스크롤 영역',
    '고정 영역 안의 긴 목록을 탐색합니다. 주요 동작은 스크롤 밖에 둡니다.',
  ],
  Dialog: [
    '대화상자',
    '결정이 필요한 작업에 사용합니다. 닫은 뒤 실행 버튼으로 포커스를 돌려줍니다.',
  ],
  DropdownMenu: ['동작 메뉴', '정렬이나 추가 동작을 목록으로 제공합니다.'],
  Popover: [
    '팝오버',
    '작은 설정이나 보조 정보를 실행 버튼 가까이에 표시합니다.',
  ],
  Tooltip: [
    '툴팁',
    '아이콘의 기능을 설명합니다. 키보드로도 읽을 수 있게 하고 필수 정보는 본문에 둡니다.',
  ],
};
export const label = (name: string) => notes[name]?.[0];
export interface Reference {
  name: string;
  locations: string[];
  nested?: string[];
  snippet?: string;
  inputs: {
    name: string;
    type: string;
    optional: boolean;
    description: string;
  }[];
}
const descriptions: Record<string, string> = {
  product: '사용자와 조직의 작업 공간 데이터',
  authenticated: '현재 로그인 세션',
  identity: '시연 역할과 부서',
  profile: '표시할 사용자 프로필',
  setPreferredCompact: '사이드바의 접힘 상태를 변경',
  opened: '현재 열린 메뉴',
  setOpened: '열린 메뉴 변경',
  sample: '가상 데이터 사용 여부',
  base: '화면의 기준 경로',
  onSubmit: '양식을 제출할 때 실행',
  onOpenChange: '열림 상태가 바뀔 때 실행',
  onSelect: '항목을 선택할 때 실행',
  onCancel: '취소할 때 실행',
  onSave: '저장할 때 실행',
  onDelete: '삭제 요청을 전달',
  data: '화면을 구성하는 데이터',
  document: '대상 문서',
  status: '현재 처리 상태',
  options: '선택 가능한 항목',
  label: '표시 이름',
  description: '보조 설명',
  id: '고유 식별자',
  error: '요청 실패 정보',
  name: '항목 이름',
  href: '이동할 경로',
  active: '현재 선택 여부',
  role: '역할',
  user: '사용자 정보',
  icon: '표시할 아이콘',
  variant: '시각적 강조 방식',
  size: '표시 크기',
  asChild: '자식 요소에 스타일과 동작 전달',
  children: '내부에 표시할 내용',
  open: '열림 상태',
  onClose: '닫을 때 실행',
  onChange: '값이 바뀔 때 실행',
  value: '현재 값',
  title: '화면에 표시할 제목',
  compact: '축소 모드',
  items: '표시할 항목 목록',
  disabled: '조작 제한',
  loading: '데이터 로딩 여부',
  className: '추가 스타일',
  isActive: '현재 경로 판별',
  onClick: '클릭 시 실행',
};
export function ReferencePanel({ entry }: { entry: Reference }) {
  return (
    <details className="story-source">
      <summary>{entry.name} · 입력값과 실제 사용 위치</summary>
      {entry.nested?.length ? (
        <p>
          이 화면에서 함께 사용하는 내부 컴포넌트 · {entry.nested.join(' · ')}
        </p>
      ) : null}
      {entry.inputs.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>속성</th>
                <th>타입</th>
                <th>필수 여부</th>
                <th>설명</th>
              </tr>
            </thead>
            <tbody>
              {entry.inputs.map((p) => (
                <tr key={p.name}>
                  <td>{p.name}</td>
                  <td>{p.type}</td>
                  <td>{p.optional ? '선택' : '필수'}</td>
                  <td>{p.description || descriptions[p.name] || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {entry.snippet && (
        <>
          <h4>실제 JSX 호출부 발췌</h4>
          <pre>{entry.snippet}</pre>
        </>
      )}
      {entry.locations.length > 0 ? (
        <>
          <h4>사용 파일 · {entry.locations.length}개</h4>
          {entry.locations.map((path) => (
            <code key={path}>{path}</code>
          ))}
        </>
      ) : (
        <p>직접 호출하는 JSX가 없습니다. 동적 연결은 포함하지 않습니다.</p>
      )}
    </details>
  );
}
export function Guide({ name, group }: { name: string; group: string }) {
  const info = notes[name];
  return (
    <header className="guide-title">
      <strong>{info?.[0] ?? group}</strong> <code>{name}</code>
      <p>
        {info?.[1] ??
          (name.endsWith('Dialog')
            ? '대화상자의 열기와 닫기, 취소 후 입력 상태를 확인합니다.'
            : name.endsWith('Skeleton')
              ? '데이터를 불러오는 동안 콘텐츠의 배치와 높이를 유지합니다.'
              : group +
                ' 화면의 예시입니다. 아래에서 실제 호출부와 컴포넌트에 전달하는 값을 확인할 수 있습니다.')}
      </p>
    </header>
  );
}
const ui =
  Object.values(
    import.meta.glob<Record<string, Reference[]>>('./generated/ui.json', {
      eager: true,
      import: 'default',
    }),
  )[0] ?? {};
export function documented(name: string, Demo: ComponentType) {
  const key = name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
  return {
    name: label(name) ?? name,
    render: () => (
      <section className="catalog">
        <Guide name={name} group="공용 UI" />
        <div className="ui-preview">
          <Demo />
        </div>
        {ui[key]?.map((entry) => (
          <ReferencePanel key={entry.name} entry={entry} />
        ))}
      </section>
    ),
  };
}
