'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { driver, type DriveStep, type Driver } from 'driver.js';
import 'driver.js/dist/driver.css';

type Hint = [string, string, string];
function hints(path: string): Hint[] {
  if (/^\/companies\/[^/]+\/administrators$/.test(path))
    return [
      [
        '.companyBoardHeader',
        '관리자 초대',
        '대표만 관리자를 초대하고 관리할 수 있어요. 초대할 이메일을 쉼표나 Enter로 구분하면 뱃지가 만들어져요. 한 번에 최대 50명까지 각자 초대장을 받아요.',
      ],
      [
        '.companyRoster',
        '사원 권한 관리',
        '관리자는 기본적으로 회사 운영 기능만 사용해요. 사원 권한을 켤 때 팀장·팀원 역할과 참여 스페이스를 선택하세요. 문서 접근은 배정과 문서의 검토·참조 권한을 함께 따릅니다.',
      ],
      [
        '.companyInviteList',
        '보낸 초대 확인',
        '발송 상태와 수락 여부가 자동으로 갱신돼요. 실패한 주소만 다시 보낼 수 있고, 재발송하면 이전 링크는 취소됩니다. 비활성화는 해당 회사의 접근만 중지해요.',
      ],
    ];
  if (/^\/companies\/[^/]+\/employees$/.test(path))
    return [
      [
        '.companyBoardHeader',
        '회사 사원 관리',
        '관리자 계정으로 일반 사원의 역할과 스페이스를 관리해요. 스페이스가 없다면 먼저 만들고 구성원을 초대하세요.',
      ],
      [
        '.companyRosterToolbar',
        '직원 찾기',
        '이름·이메일로 검색하거나 역할·스페이스로 목록을 좁힐 수 있어요.',
      ],
      [
        '.companyRoster',
        '역할과 스페이스 이동',
        '팀장으로 바꿀 때 담당 팀을 확인하세요. 스페이스 이동은 출발 배정만 제거하고 도착 공간에 추가하며 다른 배정과 작성 이력은 남아요. 관리자 겸임 권한은 대표가 별도로 관리합니다.',
      ],
    ];
  if (path.startsWith('/admin-invite/'))
    return [
      [
        '.companyAccept',
        '관리자 초대',
        '계정이 없으면 초대받은 이메일로 회원가입하고, 있으면 로그인하세요. 초대 수락은 로그인 후 홈의 초대장에서 해요.',
      ],
    ];
  if (path === '/onboarding/company')
    return [
      [
        '.companyCreateForm',
        '회사 등록은 선택이에요',
        '회사 이름과 규모를 선택하거나 건너뛰세요. 홈의 회사 만들기로 나중에 등록할 수 있어요. 한 이메일로 회사 하나를 만들 수 있고, 등록 후 관리자 관리보드에서 여러 관리자를 초대할 수 있어요.',
      ],
    ];
  if (path === '/verify-email')
    return [
      [
        '.pb-otp-form',
        '인증번호 입력',
        '메일로 받은 6자리 번호를 입력하거나 붙여넣으세요. 마지막 숫자를 입력하면 자동으로 확인하고, 인증이 끝나면 작성하던 회원가입 화면으로 돌아가요.',
      ],
      [
        '.pb-otp-page header',
        '받는 이메일 확인',
        '표시된 주소의 받은 편지함과 스팸함을 확인하세요. 개발용 메일함 링크가 보이면 실제 이메일 대신 해당 메일함에서 번호를 확인해요.',
      ],
      [
        '.pb-otp-actions',
        '새 인증번호 받기',
        '재발송 대기가 끝나면 새 번호를 받을 수 있어요. 새 번호를 받으면 이전 번호는 사용할 수 없어요. 확인 오류가 발생하면 상태 확인으로 결과를 다시 확인하세요.',
      ],
    ];
  if (path === '/spaces/new' || path === '/onboarding/space')
    return [
      [
        '.spaceAvatarPicker',
        '스페이스 이미지',
        '사진을 업로드하고 프레임에 맞게 자르세요. 사진을 적용하면 색상 선택이 잠기고 삭제하면 다시 선택할 수 있어요.',
      ],
      [
        'form',
        '스페이스 만들기',
        '스페이스 이름을 입력하세요. 게임 연결은 선택 사항이고, 첫 스페이스는 건너뛸 수 있어요.',
      ],
    ];
  if (
    path === '/login' ||
    path.startsWith('/login/') ||
    path === '/signup' ||
    path === '/forgot-password' ||
    path === '/reset-password'
  )
    return [
      [
        'form',
        '계정 정보 입력',
        path === '/signup'
          ? '이름·이메일·비밀번호와 필수 동의를 입력하세요. 작성 내용은 다음 단계로 이어집니다.'
          : '화면의 안내에 따라 계정 정보를 입력하세요. 비밀번호 옆 눈 아이콘으로 입력 내용을 확인할 수 있어요.',
      ],
    ];
  if (path === '/onboarding/administrator')
    return [
      [
        'header',
        '임원과 관리자 계정 분리',
        '회사를 만든 계정은 임원이에요. 최초 관리자는 창립 임원이 지정하고 이후 관리자 추가와 권한 관리는 관리자가 담당해요.',
      ],
      [
        '.administratorSteps',
        '세 단계로 등록하기',
        '관리자 이메일을 입력하고 초대 링크를 전달하면, 초대받은 분이 가입해 등록을 마쳐요. 현재 단계는 진한 색으로 표시해요.',
      ],
      [
        '.administratorStage',
        '초대 만들기와 전달',
        '이메일은 자동 발송되지 않아요. 생성한 링크를 화면을 떠나기 전에 복사해 직접 전달하세요. 대기 중에는 상태가 자동 갱신돼요. 링크를 다시 만들려면 이메일을 입력하고 확인 팝업에서 새 링크 만들기를 누르세요. 기존 링크는 사용할 수 없게 됩니다.',
      ],
    ];
  if (path.startsWith('/onboarding/') || path.startsWith('/invite/'))
    return [
      [
        'form',
        '팀과 함께 시작하기',
        '회사나 초대 정보를 확인하고 필요한 항목을 입력하세요. 표시된 필수 입력을 완료한 뒤 다음 단계로 이동해요.',
      ],
      [
        'main h1',
        '현재 단계',
        '현재 화면의 안내를 확인하세요. 뒤로 이동하거나 초대를 건너뛰어 나중에 이어갈 수도 있어요.',
      ],
    ];
  if (path === '/workspace')
    return [
      [
        'main aside',
        '서버 스페이스',
        '참여 중인 스페이스를 선택하세요. 관리자 계정은 회사 구성원과 초대를 관리할 수 있어요.',
      ],
      [
        'main section',
        '문서와 양식',
        '문서 작성·검토·코멘트와 회사 템플릿을 서버에 저장합니다. 저장 실패 안내가 있으면 입력을 유지한 채 다시 시도하세요.',
      ],
      [
        'form',
        '계정으로 연결',
        '계정으로 로그인하거나 회사를 생성해 실제 서버 데이터를 사용하세요.',
      ],
    ];
  if (path === '/contact')
    return [
      [
        '.contactTypeChoices',
        '문의 분류',
        '사용 방법·오류·계정 등 문의할 주제를 선택하세요.',
      ],
      [
        '.contactFormFields',
        '문의 내용',
        '재현 상황과 스크린샷을 첨부할 수 있어요. 현재는 화면 프리뷰이며 실제 문의를 전송하지 않아요.',
      ],
    ];
  if (path === '/welcome')
    return [
      [
        '.welcomeCopy',
        'Papers 시작하기',
        '문서 작성·검토·공유를 연결하는 팀 협업 플랫폼이에요. 시작하기로 가입하거나 소개에서 실제 화면을 살펴보세요.',
      ],
      [
        '.marketWorkflow',
        '하나로 이어지는 작업',
        '작성, 검토, 전달, 발견 순서로 문서의 흐름을 확인하세요.',
      ],
      [
        '.marketBento',
        '기능 둘러보기',
        '보드, 템플릿과 블록, 오목이의 역할을 알아볼 수 있어요.',
      ],
    ];
  if (path === '/about')
    return [
      [
        '.aboutHero',
        '서비스 이해하기',
        'Papers가 문서를 팀의 지식으로 연결하는 과정을 소개해요.',
      ],
      [
        '.aboutAnchorNav',
        '원하는 기능으로 이동',
        '작성·검토·공유·발견을 눌러 실제 제품 화면과 설명을 함께 살펴보세요.',
      ],
    ];
  if (path === '/pricing')
    return [
      [
        '.billingSwitch',
        '결제 주기',
        '월간·연간 예시 금액을 비교할 수 있어요.',
      ],
      [
        '.pricingCards',
        '팀에 맞는 플랜',
        '팀 규모별 제공량을 비교하세요. 결제 버튼은 준비 중 안내만 표시하며 결제하지 않아요.',
      ],
      [
        '.planComparison',
        '상세 비교',
        '각 플랜의 기능과 수량을 한눈에 확인하세요.',
      ],
    ];
  if (path === '/terms' || path === '/privacy')
    return [
      [
        '.policyNav',
        '필요한 조항 찾기',
        '목차에서 조항을 누르면 해당 내용으로 이동해요.',
      ],
      [
        '.policyBody',
        '정책 읽기',
        '현재 정책은 검토용 초안이에요. 확정 문서는 출시 전에 안내합니다.',
      ],
    ];
  if (path === '/guide')
    return [
      [
        '.guideSearch',
        '사용법 검색',
        '궁금한 기능 이름으로 가이드를 찾아보세요.',
      ],
      [
        '.guideFilters',
        '주제 선택',
        '시작하기·문서 작성·검토·보고서로 범위를 좁혀보세요.',
      ],
      [
        '.guideGrid',
        '따라 해보기',
        '단계별로 알아보기를 펼친 뒤 제품 화면으로 이동해 직접 사용해 보세요.',
      ],
    ];
  if (path === '/calendar')
    return [
      [
        '.calendarMain > header',
        '일정의 범위',
        '이전·다음 달로 이동하거나 오늘로 돌아오세요.',
      ],
      [
        '.calendarGrid, .calendarPage',
        '날짜별 일정',
        '날짜를 선택하면 오른쪽에서 해당 날짜의 일정을 읽을 수 있어요. 일정 추가에서 이름·시간·분류를 입력하고 저장하세요. 직접 만든 일정의 수정·삭제도 상세 패널에서 진행해요. 연결 문서의 접근 권한이 없는 일정은 열 수 없어요.',
      ],
    ];
  if (path.includes('/templates') || path.includes('/blocks'))
    return [
      [
        '.librarySearch input, input[type="search"]',
        '양식 찾기',
        '이름이나 설명에 포함된 키워드를 입력하세요. 템플릿은 문서 전체의 양식이고, 블록은 표·체크리스트처럼 본문에 삽입하는 일부 양식이에요.',
      ],
      [
        '.libraryFilters',
        '자주 쓰는 양식 모으기',
        '전체·내 양식·인기 등의 필터로 목록을 전환하세요. 별표를 누른 양식은 즐겨찾기에서 다시 찾을 수 있고, 선택 전 오른쪽에는 최근 사용한 양식이 표시돼요.',
      ],
      [
        '.gallery',
        '양식 미리보기',
        '카드의 썸네일에서 표·목록·이미지 구성을 살펴보세요. 클릭하면 오른쪽에 실제 본문이 열리고, 다른 카드를 클릭하면 미리보기가 바뀌어요.',
      ],
      [
        '.libraryPreview',
        '양식 사용',
        '별표로 자주 쓰는 양식을 모으고 복제로 내 양식을 만들 수 있어요. 사용 가능한 계정은 사용 버튼으로 문서 작성을 시작해요. 관리자는 양식을 관리하며 일반 문서 작성은 제한돼요.',
      ],
    ];
  if (path.includes('/docs/') && path.endsWith('/edit'))
    return [
      [
        '.bn-editor',
        '본문 작성',
        '빈 줄에서 /를 입력하면 표·체크리스트·이미지·패널을 넣을 수 있어요. 텍스트를 선택해 서식을 바꾸고 블록 옆 손잡이로 순서를 옮기세요. 이미지와 링크 입력창에서 먼저 삽입을 마친 뒤 문서를 저장하세요.',
      ],
      [
        '.writeSidebarContent',
        '문서 정보와 양식',
        '문서 정보 탭에서 제목·검토 담당자·참조자를 확인하세요. 템플릿은 본문 전체를 바꾸고 블록은 일부 내용을 추가하므로 적용 안내를 확인해 주세요. 저장 오류가 표시되면 이동하지 말고 다시 저장하세요.',
      ],
    ];
  if (path.endsWith('/board'))
    return [
      [
        'input[placeholder]',
        '문서 찾기',
        '제목·작성자 검색과 우선순위·유형·수정일 필터를 함께 사용할 수 있어요. 결과가 없으면 필터를 전체로 되돌려보세요.',
      ],
      [
        '.boardLanes',
        '문서 진행 상태',
        '카드를 클릭하면 문서가 열려요. 카드 메뉴 또는 드래그로 허용된 상태 변경을 요청할 수 있고, 권한이 없는 변경은 적용되지 않아요. 반려 문서는 코멘트의 사유를 확인한 뒤 수정해 다시 검토 요청하세요.',
      ],
    ];
  if (path.includes('/members'))
    return [
      [
        '.memberToolbar',
        '구성원 관리',
        '이름을 검색하고 역할별로 구성원을 좁혀보세요. 조직도에서는 소속 관계를, 목록에서는 구성원의 상세 정보를 확인할 수 있어요.',
      ],
      [
        '.memberOrgChart, .memberTable:not([hidden])',
        '구성원 목록',
        '관리자는 구성원의 역할과 소속을 관리해요. 변경 전 확인 창에서 대상을 다시 확인하세요. 관리자 권한이 일반 문서 본문 열람 권한까지 의미하지는 않아요.',
      ],
    ];
  if (path.includes('/reports'))
    return [
      [
        '[role="tablist"]',
        '보고서 범위',
        '주차와 분류를 선택해 보고 싶은 보고서를 찾아보세요.',
      ],
      [
        '.pb-home-styles-main',
        '보고서 읽기',
        '지표의 변화와 근거를 확인하고 비교·내보내기 기능을 이용하세요.',
      ],
    ];
  if (path.endsWith('/settings') || path === '/me')
    return [
      [
        '[role="tablist"]',
        '설정 항목',
        '프로필·알림·보안 또는 스페이스 설정 탭을 선택하세요. 각 탭은 개별로 저장하며 다른 탭에서 작성한 내용은 자동 저장되지 않아요.',
      ],
      [
        'form',
        '변경 저장',
        '이미지를 업로드하면 자르기 창에서 크기와 위치를 조절할 수 있어요. 스페이스 이미지를 사용하면 아이콘 색상은 잠기며 삭제하면 다시 선택할 수 있어요. 저장 버튼으로 현재 탭을 반영하고 취소로 되돌리세요. 알림·보고서의 실제 연동 범위는 각 항목의 안내를 확인해 주세요.',
      ],
    ];
  if (path.includes('/docs/'))
    return [
      [
        '.pb-home-styles-main',
        '문서 열람과 검토',
        '본문과 문서 정보를 읽고 코멘트를 남기세요. 지정된 리뷰어에게만 확정·반려 작업이 표시돼요.',
      ],
    ];
  if (path.includes('/omok'))
    return [
      [
        'textarea, input[type="text"]',
        '오목이에게 질문',
        '찾고 싶은 내용이나 작성할 문서의 목적을 구체적으로 입력하세요.',
      ],
    ];
  if (path === '/search')
    return [
      [
        'input[type="search"], input',
        '검색',
        '제목이나 본문의 단어를 입력하고 스페이스·상태 필터로 범위를 좁혀보세요. 현재는 키워드 검색이며 AI 의미 검색은 연결 전이에요. 접근 권한이 없는 본문은 검색 결과에 포함되지 않아요.',
      ],
    ];
  if (path === '/notifications')
    return [
      [
        '.pb-home-styles-main',
        '알림 확인',
        '알림을 선택하면 연결된 문서로 이동해요. 읽음 상태는 계정에 저장됩니다. 화면이 활성화된 동안 약 30초마다 새 알림을 확인하며, 문서 접근 권한이 바뀌면 해당 알림은 표시되지 않을 수 있어요.',
      ],
    ];
  return [
    [
      '.folderShelf',
      '스페이스 선택',
      '폴더를 클릭해 해당 스페이스의 보드를 여세요. 핀 버튼으로 자주 쓰는 스페이스를 앞에 고정할 수 있어요. 스페이스가 없으면 회사 관리자에게 참여 또는 생성을 요청하세요.',
    ],
    [
      '.homeV3Recent, .documents-table-scroll',
      '내 문서 확인',
      '최근 문서에서 제목·유형·상태와 소속 스페이스를 확인하세요. 본문 열람은 문서 권한에 따라 달라지고, 관리자는 일반 문서 본문을 열 수 없어요.',
    ],
    [
      '.homeMonth',
      '일정 확인',
      '날짜를 선택해 검토 마감과 팀 일정을 확인하세요. 월 제목으로 전체 캘린더를 열 수 있어요.',
    ],
  ];
}
export function usePageGuide() {
  const path = usePathname();
  const active = useRef<Driver | null>(null);
  useEffect(
    () => () => {
      active.current?.destroy();
      active.current = null;
    },
    [path],
  );
  return () => {
    active.current?.destroy();
    const trigger = document.activeElement as HTMLElement | null;
    const route =
      path === '/' && document.querySelector('.welcomeCopy')
        ? '/welcome'
        : path;
    const steps: DriveStep[] = hints(route).flatMap(
      ([selector, title, description]) => {
        const element = document.querySelector(selector);
        return element && element.getBoundingClientRect().width > 0
          ? [{ element, popover: { title, description } }]
          : [];
      },
    );
    if (!steps.length)
      steps.push({
        popover: {
          title: '현재 페이지 이용하기',
          description:
            '메뉴에서 작업할 영역을 선택하고, 화면의 입력과 작업 버튼을 이용하세요.',
        },
      });
    active.current = driver({
      steps,
      animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      showProgress: true,
      nextBtnText: '다음',
      prevBtnText: '이전',
      doneBtnText: '닫기',
      progressText: '{{current}} / {{total}}',
      popoverClass: 'pb-page-guide',
      overlayOpacity: 0.4,
      stagePadding: 6,
      stageRadius: 12,
      popoverOffset: 16,
      disableActiveInteraction: true,
      onDestroyed: () => {
        trigger?.focus({ preventScroll: true });
      },
    });
    active.current.drive();
  };
}
