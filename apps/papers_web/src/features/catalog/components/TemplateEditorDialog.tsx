
import { marketingClassNames } from "@/features/marketing/components/marketingStyles";

import { catalogClassNames } from "@/features/catalog/components/catalogStyles";

import { managementClassNames } from "@/components/common/ManagementStyles";

import { WorkspaceField, WorkspaceActions } from '@/features/workspace/components/WorkspacePrimitives';
import { useId, useRef, useState } from 'react';
import { Button } from '@/components/ui';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import type { CustomTemplate } from '@/features/catalog/utils/customTemplates';

export function TemplateEditorDialog({
  initial,
  onClose,
  onSave,
  nameTaken,
}: {
  initial: CustomTemplate;
  onClose: () => void;
  onSave: (template: CustomTemplate) => boolean | Promise<boolean>;
  nameTaken: (name: string) => boolean;
}) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const formId = useId();
  const editorRoot = useRef<HTMLDivElement>(null);
  const invalid = !draft.name.trim() || nameTaken(draft.name.trim());
  function deferEscapeToEditor(event: KeyboardEvent) {
    const editor = editorRoot.current;
    if (!editor) return;
    const roots: HTMLElement[] = [editor];
    // BlockNote's mobile toolbar and its popups portal outside the dialog.
    document
      .querySelectorAll('.bn-mobile-formatting-toolbar')
      .forEach((bar) => {
        const root = bar.closest<HTMLElement>('.bn-root');
        if (
          root &&
          (editor.contains(document.activeElement) ||
            (event.target instanceof Node && root.contains(event.target)))
        )
          roots.push(root);
      });
    const selector = [
      '.bn-suggestion-menu',
      '.bn-frimousse-picker',
      '.bn-formatting-toolbar',
      '.bn-link-toolbar',
      '.bn-panel',
      '[data-slot="popover-content"][data-open]',
      '[data-slot="dropdown-menu-content"][data-open]',
      '[data-slot="dropdown-menu-sub-content"][data-open]',
      '[data-slot="select-content"][data-open]',
    ].join(', ');
    const hasOverlay = roots.some((root) =>
      Array.from(root.querySelectorAll<HTMLElement>(selector)).some(
        (element) =>
          // The persistent mobile toolbar itself is not Escape-dismissable.
          !(
            element.matches('.bn-formatting-toolbar') &&
            element.closest('.bn-mobile-formatting-toolbar')
          ) &&
          !element.closest('[hidden], [data-closed]') &&
          element.getClientRects().length > 0 &&
          getComputedStyle(element).visibility !== 'hidden',
      ),
    );
    // Radix listens during document capture; let BlockNote's later Floating UI
    // handler close its overlay without dismissing this form or stopping Escape.
    if (hasOverlay) event.preventDefault();
  }
  return (
    <WorkspaceDialog
      open
      onOpenChange={(open) => {
        if (!open && !savingRef.current) onClose();
      }}
      title={
        initial.name
          ? initial.name + ' 편집'
          : initial.kind === 'block'
            ? '새 블록 만들기'
            : '새 템플릿 만들기'
      }
      className={marketingClassNames(catalogClassNames(managementClassNames("templateComposerDialog sm:max-w-[calc(100vw-80px)]")))}
      wide
      onEscapeKeyDown={deferEscapeToEditor}
    >
      <div className={marketingClassNames(catalogClassNames(managementClassNames("templateComposer")))}>
        <section className={marketingClassNames(catalogClassNames(managementClassNames("templateComposerEditor")))}>
          <p className={marketingClassNames(catalogClassNames(managementClassNames("mb-3 text-sm text-muted-foreground")))}>
            문서에 반복해서 사용할 본문을 작성하세요. / 를 누르면 블록을 추가할
            수 있어요.
          </p>
          <div ref={editorRoot} className={marketingClassNames(catalogClassNames(managementClassNames("min-h-56 rounded-xl border-0")))}>
            <DynamicEditor
              body={draft.body}
              sections={draft.sections}
              editable={!saving}
              toolbar
              onChange={(content) => {
                setDraft((current) => ({ ...current, ...content }));
                return true;
              }}
            />
          </div>
        </section>
        <aside className={marketingClassNames(catalogClassNames(managementClassNames("templateComposerMeta")))}>
          <form
            id={formId}
            onSubmit={async (e) => {
              if (e.target !== e.currentTarget) return;
              e.preventDefault();
              if (invalid || savingRef.current) return;
              savingRef.current = true;
              setSaving(true);
              setError('');
              try {
                const ok = await onSave({
                  ...draft,
                  name: draft.name.trim(),
                  description: draft.description.trim(),
                });
                if (ok) onClose();
                else
                  setError(
                    '양식을 저장하지 못했어요. 입력한 내용을 유지했으니 다시 시도해 주세요.',
                  );
              } catch (error) {
                setError(
                  error instanceof Error
                    ? error.message
                    : '저장하지 못했어요. 다시 시도해 주세요.',
                );
              } finally {
                savingRef.current = false;
                setSaving(false);
              }
            }}
          >
            <WorkspaceField><label className={marketingClassNames(catalogClassNames(managementClassNames("field")))}>
              양식 이름 *
              <input
                required
                disabled={saving}
                maxLength={120}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </label></WorkspaceField>
            <WorkspaceField><label className={marketingClassNames(catalogClassNames(managementClassNames("field")))}>
              설명
              <textarea
                rows={2}
                disabled={saving}
                maxLength={1000}
                value={draft.description}
                onChange={(e) =>
                  setDraft({ ...draft, description: e.target.value })
                }
              />
            </label></WorkspaceField>
          </form>
          {draft.name.trim() && nameTaken(draft.name.trim()) && (
            <p role="alert">같은 이름의 템플릿이 있어요.</p>
          )}
          {error && <p role="alert">{error}</p>}
          <WorkspaceActions><div className={marketingClassNames(catalogClassNames(managementClassNames("actions mt-auto")))}>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={onClose}
            >
              취소
            </Button>
            <Button type="submit" form={formId} disabled={invalid || saving}>
              {saving
                ? '저장 중…'
                : initial.kind === 'block'
                  ? '블록 저장'
                  : '템플릿 저장'}
            </Button>
          </div></WorkspaceActions>
        </aside>
      </div>
    </WorkspaceDialog>
  );
}
