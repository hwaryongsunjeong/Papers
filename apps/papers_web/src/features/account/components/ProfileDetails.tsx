'use client';
import { managementClassNames } from '@/components/common/ManagementStyles';

import Link from 'next/link';
import {
  BookOpen,
  CalendarDays,
  FileText,
  ArrowUpRight,
  Sparkles,
} from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { useStored, subscribe } from '@/features/workspace/hooks/useStored';
import { readSpace } from '@/features/spaces/utils/spacePreview';
import { useBoardDocuments } from '@/features/documents/hooks/useBoardDocuments';
export function ProfileDetails() {
  const [saved, persist] = useStored('profile-details', {
    bio: '',
    focus: '',
    hours: '09:00 – 18:00',
    timezone: 'Asia/Seoul',
  });
  const [draft, D] = useState<typeof saved | null>(null),
    [message, M] = useState('');
  const value = draft || saved;
  const space = useSyncExternalStore(
    subscribe,
    () => readSpace()?.id || 'demo',
    () => 'demo',
  );
  const docs = useBoardDocuments(space);
  return (
    <section className={managementClassNames('profileDetails')}>
      <div className={managementClassNames('profileDetailsHeading')}>
        <div>
          <span>MY WORKSPACE</span>
          <h2>나의 업무 공간</h2>
        </div>
        <Link href="/guide">
          활용 가이드 <ArrowUpRight size={15} />
        </Link>
      </div>
      <div className={managementClassNames('profileOverview')}>
        <article>
          <FileText />
          <b>{docs.length}</b>
          <span>{space === 'demo' ? '예시 부서 문서' : '현재 부서 문서'}</span>
        </article>
        <article>
          <CalendarDays />
          <b>{value.hours}</b>
          <span>나의 업무 시간</span>
        </article>
        <article>
          <BookOpen />
          <Link href={'/spaces/' + space + '/templates'}>
            자주 쓰는 양식 찾기 <ArrowUpRight size={15} />
          </Link>
          <span>다음 문서의 시작점</span>
        </article>
      </div>
      <div className={managementClassNames('profileDetailGrid')}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (persist(value)) {
              D(null);
              M('업무 소개를 저장했어요.');
            } else M('저장하지 못했어요. 입력을 유지했어요.');
          }}
        >
          <h3>팀에게 나를 소개해요</h3>
          <p>함께 일할 때 도움이 되는 나의 업무와 관심사를 남겨보세요.</p>
          <label>
            소개
            <textarea
              maxLength={1000}
              value={value.bio}
              onChange={(e) => D({ ...value, bio: e.target.value })}
              placeholder="어떤 일을 맡고 있나요? 함께 일할 때 알려주고 싶은 점을 적어주세요."
            />
          </label>
          <label>
            집중하고 있는 일
            <input
              maxLength={120}
              value={value.focus}
              onChange={(e) => D({ ...value, focus: e.target.value })}
              placeholder="이번 분기 목표, 담당 프로젝트…"
            />
          </label>
          <div className={managementClassNames('profileTimeFields')}>
            <label>
              업무 시간
              <input
                maxLength={60}
                value={value.hours}
                onChange={(e) => D({ ...value, hours: e.target.value })}
              />
            </label>
            <label>
              시간대
              <select
                value={value.timezone}
                onChange={(e) => D({ ...value, timezone: e.target.value })}
              >
                {[
                  'Asia/Seoul',
                  'Asia/Tokyo',
                  'America/Los_Angeles',
                  'Europe/London',
                  'UTC',
                ].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          </div>
          <div className={managementClassNames('profileDetailSave')}>
            <span role="status">{message}</span>
            <button type="submit" disabled={!draft}>
              소개 저장
            </button>
          </div>
        </form>
        <aside>
          <div className={managementClassNames('profileQuickStart')}>
            <Sparkles />
            <h3>나에게 맞는 시작</h3>
            <p>
              반복되는 업무는 양식으로 남기고,
              <br />
              팀의 피드백은 문서 옆에서 나누세요.
            </p>
            <Link href={'/spaces/' + space + '/templates'}>
              템플릿 탐색 <ArrowUpRight size={15} />
            </Link>
            <Link href={'/spaces/' + space + '/board'}>
              진행 중인 문서 <ArrowUpRight size={15} />
            </Link>
            <Link href="/calendar">
              일정 살펴보기 <ArrowUpRight size={15} />
            </Link>
          </div>
          <div className={managementClassNames('profileRecent')}>
            <h3>현재 부서 문서</h3>
            {docs.slice(0, 4).map((d) => (
              <Link
                key={d.id}
                href={
                  '/spaces/' +
                  space +
                  '/docs/' +
                  encodeURIComponent(d.id) +
                  (d.status === '작성한 문서' ? '/edit' : '')
                }
              >
                <FileText size={16} />
                <span>
                  {d.title || '제목 없음'}
                  <small>{d.status}</small>
                </span>
                <ArrowUpRight size={14} />
              </Link>
            ))}
            {!docs.length && <p>첫 문서를 만들어 업무 기록을 시작해 보세요.</p>}
          </div>
        </aside>
      </div>
    </section>
  );
}
