'use client';
import { FileText, Blocks, Search, Star, Plus } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { useLibraryState } from '../hooks/useLibraryState';
import { TemplateThumbnail } from './TemplateThumbnail';
import { TemplateEditorDialog } from './TemplateEditorDialog';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import {
  DocumentReadLayout,
  DocumentReadHeader,
} from '@/features/documents/components/DocumentReadLayout';
import {
  libraryContent,
  customTemplate,
  type TemplateContent,
} from '../utils/customTemplates';
import { findTemplate } from '../utils/templateCatalog';
import {
  blockContent,
  documentContent,
} from '@/features/editor/utils/editorContent';
export function DocumentLibrary(
  props: Parameters<typeof useLibraryState>[0] & {
    onCreateDocument: (
      name: string,
      content: TemplateContent,
      templateId?: string,
    ) => void;
  },
) {
  const model = useLibraryState(props);
  const {
    template,
    chosen,
    custom,
    filtered,
    nameOf,
    search,
    setSearch,
    tab,
    setTab,
    tabs,
    starIds,
    toggleStar,
    choose,
    draft,
    setDraft,
    newTemplate,
  } = model;
  const contentOf = (id: string) =>
    template
      ? libraryContent(id, custom)
      : (customTemplate(custom, id) ?? documentContent(blockContent(id)));
  const Icon = template ? FileText : Blocks;
  return (
    <section
      data-workspace
      data-document-view="read"
      className="flex min-h-0 flex-1 flex-col"
    >
      <DocumentReadHeader className="gap-3 px-6">
        <Icon size={20} className="text-primary" />
        <h1 className="flex-1 text-lg font-semibold">
          {template ? '템플릿' : '블록'}
        </h1>
        <Button variant="outline" onClick={newTemplate}>
          <Plus size={16} />
          {template ? '새 템플릿' : '새 블록'}
        </Button>
      </DocumentReadHeader>
      <DocumentReadLayout>
        <div className="min-h-0 overflow-auto bg-muted/50 p-6 max-sm:p-4">
          <label className="mb-4 flex items-center gap-2 rounded-xl border border-border bg-background px-3">
            <Search size={16} className="text-muted-foreground" />
            <Input
              aria-label="양식 검색"
              value={search}
              onChange={(e) => {
                model.setInitialSelection('');
                setSearch(e.target.value);
              }}
              placeholder={template ? '템플릿 검색' : '블록 검색'}
              className="border-0 bg-transparent shadow-none focus-visible:ring-0"
            />
          </label>
          <div
            className="mb-5 flex flex-wrap gap-2"
            role="group"
            aria-label="양식 필터"
          >
            {tabs.map((value) => (
              <Button
                key={value}
                size="sm"
                variant={tab === value ? 'default' : 'outline'}
                aria-pressed={tab === value}
                onClick={() => {
                  model.setInitialSelection('');
                  setTab(value);
                }}
                className="rounded-lg text-xs"
              >
                {value === 'All'
                  ? '전체'
                  : value === 'My Templates'
                    ? '내 템플릿'
                    : value}
                <span className="opacity-70">
                  {model.items.filter((id) => model.inTab(id, value)).length}
                </span>
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-4">
            {filtered.map((id) => (
              <article
                key={id}
                className={`relative overflow-hidden rounded-xl border bg-background ${chosen === id ? 'border-primary ring-1 ring-primary' : 'border-border'}`}
              >
                <button
                  data-library-id={id}
                  aria-pressed={chosen === id}
                  onClick={() => choose(id)}
                  className="block w-full text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                >
                  <div className="h-40 overflow-hidden border-b border-border bg-muted/40 p-4">
                    <div className="min-h-52 origin-top rounded-md bg-white p-3 text-[8px] shadow-sm">
                      <TemplateThumbnail
                        tone="#7a1f2e"
                        name={nameOf(id)}
                        content={contentOf(id)}
                      />
                    </div>
                  </div>
                  <div className="p-4 pr-10">
                    <span className="text-xs text-muted-foreground">
                      {template
                        ? (findTemplate(id)?.label ?? '내 템플릿')
                        : '문서 블록'}
                    </span>
                    <h2 className="mt-1 break-keep text-sm font-semibold leading-6">
                      {nameOf(id)}
                    </h2>
                  </div>
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute bottom-4 right-2 size-8"
                  aria-label={`${nameOf(id)} 즐겨찾기`}
                  aria-pressed={starIds.includes(id)}
                  onClick={() => toggleStar(id)}
                >
                  <Star
                    size={15}
                    className={
                      starIds.includes(id)
                        ? 'fill-amber-400 text-amber-500'
                        : 'text-muted-foreground'
                    }
                  />
                </Button>
              </article>
            ))}
          </div>
          {!filtered.length && (
            <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
              조건에 맞는 양식이 없어요.
            </div>
          )}
        </div>
        <aside
          className="flex min-h-0 flex-col border-l border-border bg-background max-[901px]:border-l-0 max-[901px]:border-t"
          aria-label="양식 미리보기"
        >
          {chosen ? (
            <>
              <header className="border-b border-border p-5">
                <span className="text-xs text-muted-foreground">미리보기</span>
                <h2 className="mt-2 text-lg font-semibold">{nameOf(chosen)}</h2>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      model.libraryOnUse();
                      props.onCreateDocument(
                        nameOf(chosen),
                        contentOf(chosen),
                        template ? chosen : undefined,
                      );
                    }}
                  >
                    {template ? '템플릿 사용' : '블록 사용'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={model.duplicate}>
                    복사
                  </Button>
                  {model.chosenCustom && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setDraft(model.chosenCustom!)}
                    >
                      편집
                    </Button>
                  )}
                </div>
              </header>
              <div className="min-h-0 flex-1 overflow-auto p-5 [&_.bn-editor]:px-0 [&_.bn-editor]:text-sm">
                <DynamicEditor key={chosen} {...contentOf(chosen)} />
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <Icon size={32} className="text-muted-foreground" />
              <h2 className="text-base font-semibold">
                {template
                  ? '어떤 문서를 만들까요?'
                  : '필요한 블록을 골라보세요'}
              </h2>
              <p className="text-sm leading-6 text-muted-foreground">
                목록에서 선택하면 실제 문서 구성을
                <br />
                이곳에서 확인할 수 있어요.
              </p>
            </div>
          )}
        </aside>
      </DocumentReadLayout>
      {draft && (
        <TemplateEditorDialog
          key={draft.id}
          initial={draft}
          onClose={() => setDraft(null)}
          nameTaken={(name) =>
            !!findTemplate(name) ||
            custom.some((item) => item.id !== draft.id && item.name === name)
          }
          onSave={async (item) => {
            if (!(await model.saveItem(item))) return false;
            setSearch('');
            model.setQ('');
            setTab(template ? 'All' : '전체');
            model.select(item.id);
            return true;
          }}
        />
      )}
      {model.mutationError && <p role="alert">{model.mutationError}</p>}
    </section>
  );
}
