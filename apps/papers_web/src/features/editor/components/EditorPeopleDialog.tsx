'use client';
import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { catalogClassNames } from '@/features/catalog/components/catalogStyles';

import { managementClassNames } from '@/components/common/ManagementStyles';

import {
  EditorPersonPicker,
  EditorSelectAll,
  EditorPersonOptions,
} from '@/features/editor/components/EditorPeople';
import { EditorItemSearch } from '@/features/editor/components/EditorLibrary';
import { WorkspaceActions } from '@/features/workspace/components/WorkspacePrimitives';

import { Search, Check } from 'lucide-react';

import { Button } from '@/components/ui';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { UserAvatar } from '@/components/common/UserAvatar';

import type { EditorSidebarState } from '../hooks/useEditorSidebarState';
export function EditorPeopleDialog(model: EditorSidebarState) {
  const {
    update,
    personPicker,
    setPersonPicker,
    personDraft,
    setPersonDraft,
    personQuery,
    setPersonQuery,
    choices,
  } = model;
  return (
    <WorkspaceDialog
      open={personPicker !== null}
      onOpenChange={(open) => {
        if (!open) setPersonPicker(null);
      }}
      title={personPicker === 'reviewer' ? '리뷰어 선택' : '참조자 선택'}
    >
      <EditorPersonPicker>
        <div className={'writePersonPicker'}>
          <p>
            {personPicker === 'reviewer'
              ? '검토를 맡을 팀장 1명을 선택해 주세요.'
              : '이 문서를 함께 확인할 사람을 선택해 주세요.'}
          </p>
          <EditorItemSearch>
            <label className={'writeItemSearch'}>
              <Search size={15} />
              <input
                aria-label="사람 이름 검색"
                placeholder="이름으로 검색"
                value={personQuery}
                onChange={(e) => setPersonQuery(e.target.value)}
              />
            </label>
          </EditorItemSearch>
          {personPicker === 'cc' && (
            <EditorSelectAll>
              <button
                type="button"
                className={'writeSelectAll'}
                onClick={() => setPersonDraft(choices.map((m) => m.name))}
              >
                전체 추가
              </button>
            </EditorSelectAll>
          )}
          <EditorPersonOptions>
            <div
              className={'writePersonOptions'}
              role={personPicker === 'reviewer' ? 'radiogroup' : 'group'}
              aria-label={personPicker === 'reviewer' ? '리뷰어' : '참조자'}
            >
              {choices
                .filter((m) => m.name.includes(personQuery.trim()))
                .map((member) => (
                  <label key={member.name}>
                    <input
                      type={personPicker === 'reviewer' ? 'radio' : 'checkbox'}
                      name="document-people"
                      checked={personDraft.includes(member.name)}
                      onChange={() =>
                        setPersonDraft(
                          personPicker === 'reviewer'
                            ? [member.name]
                            : personDraft.includes(member.name)
                              ? personDraft.filter((n) => n !== member.name)
                              : [...personDraft, member.name],
                        )
                      }
                    />
                    <UserAvatar name={member.name} />
                    <span>
                      <strong>{member.name}</strong>
                      <small>{member.role}</small>
                    </span>
                    {personDraft.includes(member.name) && <Check size={16} />}
                  </label>
                ))}
              {!choices.some((m) => m.name.includes(personQuery.trim())) && (
                <p>검색된 사람이 없어요</p>
              )}
            </div>
          </EditorPersonOptions>
          <WorkspaceActions>
            <div
              className={marketingClassNames(
                catalogClassNames(managementClassNames('actions')),
              )}
            >
              <Button variant="outline" onClick={() => setPersonPicker(null)}>
                취소
              </Button>
              <Button
                onClick={() => {
                  update(
                    personPicker === 'reviewer'
                      ? { reviewer: personDraft[0] ?? '' }
                      : { cc: personDraft },
                  );
                  setPersonPicker(null);
                }}
              >
                확인
              </Button>
            </div>
          </WorkspaceActions>
        </div>
      </EditorPersonPicker>
    </WorkspaceDialog>
  );
}
