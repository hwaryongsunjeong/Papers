'use client';
import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { managementClassNames } from '@/components/common/ManagementStyles';

import { WorkspaceScroll } from '@/features/workspace/components/WorkspacePrimitives';
import { WorkspacePerson } from '@/features/workspace/components/WorkspacePeople';

import { UserAvatar } from '@/components/common/UserAvatar';

import {
  jobs,
  activity,
  presence,
  seed,
} from '@/features/members/__fixtures__/members';
import type { MembersState } from '../hooks/useMembersState';
export function MemberRosterTable(model: MembersState) {
  const { product, view, inactive, memberActions, filtered } = model;
  return (
    <WorkspaceScroll>
      <div
        className={marketingClassNames(
          managementClassNames('scroll memberTable'),
        )}
        hidden={view !== 'list'}
      >
        <table>
          <colgroup>
            {['29%', '9%', '18%', '10%', '24%', '10%'].map((width) => (
              <col key={width} style={{ width }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {['이름', '역할', '직무', '상태', '최근 활동', '작성 문서'].map(
                (label) => (
                  <th key={label}>{label}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {filtered.map((m) => {
              const index = seed.findIndex((s) => s.email === m.email),
                self =
                  m.email === (product?.account.user?.email ?? seed[0].email);
              const status = inactive(m.email)
                ? '비활성'
                : product
                  ? '활성'
                  : presence[index] || '오프라인';
              return (
                <tr
                  key={m.email}
                  data-self={self}
                  data-inactive={!!inactive(m.email)}
                >
                  <td>
                    <WorkspacePerson>
                      <div className={managementClassNames('person')}>
                        <span className={managementClassNames('memberAvatar')}>
                          <UserAvatar name={m.name} />
                          <i
                            className={managementClassNames('presenceDot')}
                            data-presence={status}
                          />
                        </span>
                        <span>
                          <b>{m.name}</b>
                          {self && (
                            <span
                              className={managementClassNames('memberSelf')}
                            >
                              나
                            </span>
                          )}
                          <small>{m.email}</small>
                        </span>
                      </div>
                    </WorkspacePerson>
                  </td>
                  <td>
                    <span
                      className={managementClassNames('memberRoleBadge')}
                      data-role={m.role}
                    >
                      {m.role}
                    </span>
                  </td>
                  <td>{product ? '—' : jobs[index] || '—'}</td>
                  <td>
                    <span
                      className={managementClassNames('memberPresence')}
                      data-presence={status}
                    >
                      <i />
                      {status}
                    </span>
                  </td>
                  <td>
                    <span className={managementClassNames('memberActivity')}>
                      {product ? '—' : activity[index] || '최근 활동 없음'}
                    </span>
                  </td>
                  <td>
                    <div className={managementClassNames('memberRowEnd')}>
                      <span>
                        {product
                          ? '—'
                          : ([41, 0, 27, 33, 19, 18, 52, 24, 15][index] ?? 0)}
                      </span>
                      {memberActions(m)}
                    </div>
                  </td>
                </tr>
              );
            })}
            {!filtered.length && (
              <tr>
                <td colSpan={6} className={managementClassNames('memberEmpty')}>
                  검색 조건에 맞는 구성원이 없어요.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </WorkspaceScroll>
  );
}
