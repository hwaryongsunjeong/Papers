import { Guide, ReferencePanel, type Reference } from './Guide';
import {
  defaultIdentity,
  navItems,
} from '@/features/department/utils/identity';
import { Shell } from '@/components/common/AppLayout';
import { toast } from '@/store/toast-store';
import {
  Component,
  lazy,
  Suspense,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { ToolPanelProvider } from '@/features/home/hooks/useToolPanel';
import { IdentityContext } from '@/features/auth/components/WorkspaceAuth';
import { ProductContext, type ProductData } from '@/providers/ProductProvider';
import { previewLearning } from '@/features/learning/__fixtures__/previewLearning';
import { calendarOf } from '@/features/learning/utils/format';
import { parseFilter } from '@/features/learning/utils/filters';
import {
  Dialog,
  Popover,
  PopoverTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui';
import { FileText } from 'lucide-react';
import { QueryProvider } from '@/providers/QueryProvider';
import {
  previewParentReport,
  previewSummaryReport,
} from '@/features/learning/__fixtures__/previewLearningReport';
import { createLabSnapshot } from '@/features/ai-lab/utils/report';
import { courseLogs } from '@/features/course-logs/data/courseLogs';
import { createCourseSnapshot } from '@/features/course-logs/utils/report';
import { boardCard } from '@/features/board/utils/board';
import { seedDocuments } from '@/features/documents/__fixtures__/seedDocuments';
import { calendarSeed } from '@/features/home/__fixtures__/calendarSeed';

type Props = Record<string, unknown>;
interface Entry extends Reference {
  group: string;
  name: string;
  exp: string;
  area: string;
  file: string;
  props: Props;
  keys: string[];
}
const callback = () => true;
function hydrate(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(hydrate);
  if (!value || typeof value !== 'object') return value;
  if ('$sample' in value) {
    switch (value.$sample) {
      case 'callback':
        return callback;
      case 'icon':
        return FileText;
      case 'element':
        return <FileText />;
      case 'Date':
        return new Date(2026, 11, 21);
      case 'Set':
        return new Set();
      case 'Map':
        return new Map();
    }
  }
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, hydrate(v)]),
  );
}
function example(item: Entry) {
  const props = (hydrate(item.props) ?? {}) as Props;
  const { name, area } = item;
  const course = courseLogs[0];
  const base = '/spaces/demo';
  const doc = seedDocuments('demo')[0];
  if (area === 'course-logs') {
    if ('course' in props) props.course = course;
    if ('all' in props) props.all = courseLogs;
    if ('courses' in props) props.courses = courseLogs;
    if (name === 'CourseAnalysis') props.courseId = course.id;
    if (name === 'CourseReportDocument')
      props.report = createCourseSnapshot(course, courseLogs, []);
  }
  if (area === 'ai-lab') {
    const report = createLabSnapshot(
      ['Qwen3-14B', 'Qwen3-8B'],
      '기초 수학 평가.jsonl',
      true,
    );
    if ('report' in props) props.report = report;
    if (name === 'LabReportDocument')
      props.doc = {
        title: '모델 비교 평가',
        body: '',
        updatedAt: report.createdAt,
        labReport: report,
      };
  }
  if (
    [
      'ParentReportDocument',
      'ParentReportPaper',
      'SummaryReportDocument',
    ].includes(name)
  ) {
    const parent = previewParentReport('term', 'learner001');
    if (name === 'ParentReportPaper') Object.assign(props, parent?.data);
    else
      props.report = name.includes('Parent')
        ? parent
        : previewSummaryReport('d30');
  }
  if (area === 'board') {
    if ('doc' in props) props.doc = boardCard(doc, base, null);
    if ('docs' in props)
      props.docs = seedDocuments('demo').map((d) => boardCard(d, base, null));
  }
  if (area === 'home' && name.startsWith('Calendar')) {
    if ('events' in props) props.events = calendarSeed;
    if ('event' in props) props.event = calendarSeed[0];
  }
  if (item.keys.includes('children') && !/Input$/.test(name))
    props.children = <span>학습 보고서</span>;
  if (name === 'ReportExportDialog') props.dialogOpen = true;
  if (name === 'DeleteSpaceDialog') props.deleteOpen = true;
  if (name === 'ParentMailActions')
    props.document = {
      ...(props.document as Props),
      kind: 'lms_parent',
      status: 'confirmed',
      department_key: 'service',
    };
  if (name === 'ServerDocumentConflict') props.conflict = true;
  if (name === 'ServerDocumentHistory')
    props.history = [
      {
        id: '1',
        fromStatus: 'review',
        toStatus: 'rejected',
        reason: '수치 확인 필요',
      },
    ];
  if (name === 'ModelLegend')
    props.keys = [
      { short: 'Qwen3-14B', slot: 'A' },
      { short: 'Qwen3-8B', slot: 'B' },
    ];
  if (name === 'AdministratorSetupNotice')
    props.account = {
      ...(props.account as Props),
      companies: [{ isOwner: true, name: 'Papers', id: 'demo' }],
    };
  if (area === 'lms') {
    if (name === 'VideoPlayer')
      props.lesson = {
        kind: 'video',
        seconds: 340,
        id: 'v1',
        title: '분수의 뜻',
        summary: '분모와 분자',
      };
    const quiz = {
      content_id: 'quiz01',
      track_id: 'demo',
      title: '분수의 덧셈',
      content_type: 'quiz',
      questions: [
        {
          question_id: 'q1',
          prompt: '1/4 + 2/4의 값은?',
          choices: ['1/4', '2/4', '3/4', '4/4'].map((text, choice_index) => ({
            text,
            choice_index,
          })),
        },
      ],
    };
    if ('quiz' in props) props.quiz = quiz;
    if ('course' in props)
      props.course = {
        ...(props.course as Props),
        id: 'demo',
        category: '수학',
        title: '분수와 소수',
        subtitle: '기초부터 시작하기',
        rating: 4.8,
        reviewCount: 12,
        students: 38,
        theme: 'indigo',
        instructor: { name: '김선생', intro: '수학 강사' },
        sections: [
          {
            id: 's1',
            title: '분수의 이해',
            lessons: [
              {
                id: 'v1',
                title: '분수의 뜻',
                kind: 'video',
                seconds: 340,
                summary: '분모와 분자',
              },
              {
                id: 'quiz01',
                kind: 'quiz',
                title: quiz.title,
                questions: quiz.questions,
              },
            ],
          },
        ],
      };
  }
  if (name === 'Motion')
    props.children = <button type="button">보고서 열기</button>;
  if (name === 'UploadReportEditor')
    props.report = {
      summary: '과제 제출률은 87.5%입니다.',
      findings: [
        {
          detail: '24명 중 21명이 과제를 제출했습니다.',
          quote: '수업에 24명이 참여했고, 21명이 과제를 제출했다.',
        },
      ],
    };
  if (
    name === 'ParentReportDialog' ||
    name === 'LearnerView' ||
    name === 'OverviewView'
  ) {
    const {
      dashboard: { overview, learners },
      details,
    } = previewLearning();
    const filter = parseFilter(new URLSearchParams(), overview, learners);
    Object.assign(props, {
      overview,
      details,
      filter,
      learner: learners[0],
      cal: calendarOf(overview),
      initial: learners[0].id,
      learners,
      search: (s: string) => learners.filter((x) => x.id.includes(s)),
    });
  }
  if (name === 'DocumentReviewDialog')
    Object.assign(props, {
      state: 'reject',
      error: '',
      reason: '',
      author: '김하늘',
    });
  if (['DynamicEditor', 'RichEditor'].includes(name))
    Object.assign(props, {
      body: '이번 주에는 수학 기초 과정을 학습했습니다.',
      editable: true,
      toolbar: true,
    });
  if (item.keys.includes('open')) props.open = true;
  return props;
}
class PreviewBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p role="alert">상위 화면의 상태가 필요한 예제입니다.</p>
    ) : (
      this.props.children
    );
  }
}
const user = {
  id: 'd924fd17-c811-4b4f-94d1-9f78b7b2d663',
  login_id: 'demo@example.invalid',
  name: '김하늘',
  is_active: true,
  must_change_password: false,
  created_at: '2026-12-21T00:00:00.000Z',
  version: 1,
  role: 'LEAD',
  department_key: 'service',
} as const;
function Context({ name, children }: { name: string; children: ReactNode }) {
  if (name === 'EvaluationDetails')
    return <Dialog defaultOpen>{children}</Dialog>;
  if (name === 'EditorPeopleDialog')
    return (
      <Popover defaultOpen>
        <PopoverTrigger>담당자</PopoverTrigger>
        {children}
      </Popover>
    );
  if (name === 'BoardMenuContent' || name === 'BoardMenuItem')
    return (
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>문서 메뉴</DropdownMenuTrigger>
        {name === 'BoardMenuItem' ? (
          <DropdownMenuContent>{children}</DropdownMenuContent>
        ) : (
          children
        )}
      </DropdownMenu>
    );
  if (
    [
      'ServerMoveDialog',
      'ServerDocumentPage',
      'ServerSearch',
      'ServerNotifications',
      'CompanyNavigation',
    ].includes(name)
  )
    return (
      <ProductContext.Provider
        value={
          {
            account: { user },
            preferences: { compact: false },
            notifications: [],
            templates: [],
            blocks: [],
            catalog: [],
            profile: { name: user.name },
            members: [],
            spaces: [],
            space: {
              id: 'demo',
              docs: [
                {
                  id: 'demo',
                  title: '주간 학습 현황',
                  version: 1,
                  status: 'draft',
                },
              ],
            },
          } as unknown as ProductData
        }
      >
        {children}
      </ProductContext.Provider>
    );
  if (
    [
      'DocumentSearchV2',
      'LibraryV2',
      'ConnectedCourseList',
      'DocumentActivity',
      'DocumentCommentsV2',
      'DocumentExportActions',
      'DocumentPersonalActions',
      'ParentMailActions',
      'ParentMailHistory',
      'LiveLearningReportDialog',
      'ConnectedReportDialog',
      'EmployeeDirectory',
    ].includes(name)
  ) {
    return (
      <IdentityContext.Provider
        value={{
          user:
            name === 'EmployeeDirectory'
              ? { ...user, role: 'ADMIN', department_key: null }
              : user,
          csrf_token: 'storybook-local-example-only-no-session',
        }}
      >
        {children}
      </IdentityContext.Provider>
    );
  }
  return children;
}
function Example({ item, View }: { item: Entry; View: ComponentType<Props> }) {
  const [props] = useState(() => example(item));
  const [compact, setCompact] = useState(false);
  const [reason, setReason] = useState('');
  const [decision, setDecision] = useState('reject');
  return (
    <div className="business-demo">
      <Guide name={item.name} group={item.group} />
      <code className="guide-path">
        {item.area === 'lms' ? 'lms_web' : 'papers_web'}/src/{item.file}.tsx
      </code>
      <ReferencePanel entry={item} />
      <PreviewBoundary>
        <QueryProvider>
          <ToolPanelProvider>
            <Context name={item.name}>
              <Suspense fallback={<p>불러오는 중…</p>}>
                <div data-example={item.name}>
                  {item.name === 'NavigationFeedback' && (
                    <>
                      <a href="?demo=slow" onClick={(e) => e.preventDefault()}>
                        느린 화면 전환 시연
                      </a>
                      <button
                        onClick={() =>
                          window.dispatchEvent(
                            new Event('papers:navigation-blocked'),
                          )
                        }
                      >
                        전환 취소
                      </button>
                    </>
                  )}
                  {item.name === 'Toaster' && (
                    <button
                      onClick={() => toast.success('보고서를 저장했습니다.')}
                    >
                      저장 알림 보기
                    </button>
                  )}
                  {item.name === 'ShellSidebar' ? (
                    <Shell data-compact={compact} style={{ height: 660 }}>
                      <View
                        {...props}
                        items={navItems(defaultIdentity)}
                        product={null}
                        compact={compact}
                        setPreferredCompact={setCompact}
                        isActive={(path: string) => path === '/'}
                      />
                    </Shell>
                  ) : (
                    <View
                      {...props}
                      {...(item.name === 'DocumentReviewDialog'
                        ? {
                            reason,
                            setReason,
                            state: decision,
                            onClose: () => setDecision(''),
                            onReject: () => {
                              setDecision('done');
                              return true;
                            },
                          }
                        : {})}
                    />
                  )}
                </div>
              </Suspense>
            </Context>
          </ToolPanelProvider>
        </QueryProvider>
      </PreviewBoundary>
    </div>
  );
}
export function story(
  load: () => Promise<Record<string, unknown>>,
  item: Entry,
) {
  const View = lazy<ComponentType<Props>>(async () => {
    if (item.name === 'EditorToolbar' || item.name === 'DynamicEditor') {
      const { default: Editor } =
        await import('@/features/editor/components/RichEditor');
      return {
        default: () => (
          <Editor
            body="보고서 본문을 편집해 보세요."
            editable
            toolbar
            onChange={() => true}
          />
        ),
      };
    }
    return { default: (await load())[item.exp] as ComponentType<Props> };
  });
  return { name: item.name, render: () => <Example item={item} View={View} /> };
}
