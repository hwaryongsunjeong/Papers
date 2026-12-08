'use client';
import { managementClassNames } from "@/components/common/ManagementStyles";

import { UserAvatar } from '@/components/common/UserAvatar';

import { jobs, roles, seed } from '@/features/members/__fixtures__/members';
import type { MembersState } from '../hooks/useMembersState';
export function MemberOrganizationChart(model: MembersState) {
 const { product, inactive, memberActions, filtered } = model;
 return (
<div
          className={managementClassNames("memberOrgViewport")}
          aria-label="관리자와 임원, 팀장, 직원 계층의 조직도"
          tabIndex={0}
        >
          <div className={managementClassNames("memberOrgChart")}>
            <div className={managementClassNames("memberOrgBranches")}>
              {roles
                .slice(1)
                .filter((role) => filtered.some((m) => m.role === role))
                .map((role) => (
                  <section
                    className={managementClassNames("memberOrgBranch")}
                    key={role}
                    data-role={role}
                  >
                    <h2>
                      <i data-role={role} />
                      {role}
                      <small>
                        {filtered.filter((m) => m.role === role).length}
                      </small>
                    </h2>
                    <div className={managementClassNames("memberOrgPeople")}>
                      {filtered
                        .filter((m) => m.role === role)
                        .map((m) => (
                          <article
                            key={m.email}
                            data-inactive={!!inactive(m.email)}
                          >
                            <div className={managementClassNames("memberOrgIdentity")}>
                              <UserAvatar name={m.name} />
                              <div>
                                <b>{m.name}</b>
                                <span>
                                  {inactive(m.email)
                                    ? '비활성'
                                    : product
                                      ? '직무 미등록'
                                      : jobs[
                                          seed.findIndex(
                                            (s) => s.email === m.email,
                                          )
                                        ] || '직무 미등록'}
                                </span>
                              </div>
                              {memberActions(m)}
                            </div>
                            <small>{m.email}</small>
                          </article>
                        ))}
                    </div>
                  </section>
                ))}
            </div>
            {!filtered.length && (
              <p className={managementClassNames("memberEmpty")}>검색 조건에 맞는 구성원이 없어요.</p>
            )}
          </div>
        </div>
 );
}
