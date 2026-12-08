'use client';

import {
  EditorPriority,
  EditorPeopleField,
  EditorPeopleChips,
  EditorPersonChip,
  EditorAddPerson,
} from '@/features/editor/components/EditorPeople';

import { Popover, PopoverTrigger } from '@/components/ui';
import { EditorPeopleDialog } from './EditorPeopleDialog';
import { Plus, X, Diamond } from 'lucide-react';

import { UserAvatar } from '@/components/common/UserAvatar';

import type { EditorSidebarState } from '../hooks/useEditorSidebarState';
export function EditorDocumentProperties(model: EditorSidebarState) {
  const { doc, update, openPeople } = model;
  return (
    <>
      <EditorPriority>
        <fieldset className="writePriority">
          <legend>우선순위</legend>
          {['높음', '보통', '낮음'].map((rank, i) => (
            <label key={rank}>
              <input
                type="radio"
                name="priority"
                checked={doc.priority === rank}
                onChange={() => update({ priority: rank })}
              />
              <Diamond
                size={11}
                fill="currentColor"
                style={{ color: ['#F04452', '#F5B301', '#24A875'][i] }}
              />
              {rank}
            </label>
          ))}
        </fieldset>
      </EditorPriority>
      {(['reviewer', 'cc'] as const).map((kind) => (
        <EditorPeopleField key={kind}>
          <section className="writePeopleField" key={kind}>
            <h3>
              {kind === 'reviewer' ? '리뷰어 · 팀장 1명' : '참조자 · 댓글 가능'}
            </h3>
            <EditorPeopleChips>
              <div className="writePeopleChips">
                {(kind === 'reviewer'
                  ? doc.reviewer
                    ? [doc.reviewer]
                    : []
                  : doc.cc
                ).map((name) => (
                  <EditorPersonChip key={name}>
                    <span className="writePersonChip" key={name}>
                      <UserAvatar name={name} size="group" />
                      {name}
                      <button
                        type="button"
                        aria-label={
                          name +
                          (kind === 'reviewer'
                            ? ' 리뷰어 제거'
                            : ' 참조자 제거')
                        }
                        onClick={() =>
                          update(
                            kind === 'reviewer'
                              ? { reviewer: '' }
                              : { cc: doc.cc.filter((n) => n !== name) },
                          )
                        }
                      >
                        <X size={12} />
                      </button>
                    </span>
                  </EditorPersonChip>
                ))}
                <Popover
                  open={model.personPicker === kind}
                  onOpenChange={(open) => {
                    if (open) openPeople(kind);
                    else if (model.personPicker === kind)
                      model.setPersonPicker(null);
                  }}
                >
                  <PopoverTrigger asChild>
                    <EditorAddPerson>
                      <button
                        type="button"
                        className="writeAddPerson"
                        aria-label={
                          kind === 'reviewer' ? '리뷰어 추가' : '참조자 추가'
                        }
                      >
                        <Plus size={12} />
                        추가
                      </button>
                    </EditorAddPerson>
                  </PopoverTrigger>
                  <EditorPeopleDialog model={model} kind={kind} />
                </Popover>
              </div>
            </EditorPeopleChips>
          </section>
        </EditorPeopleField>
      ))}
    </>
  );
}
