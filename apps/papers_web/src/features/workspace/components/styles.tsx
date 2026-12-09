import { assistantSurfaceClassName } from '@/features/assistant/components/assistantStyles';
import { managementSurfaceClassName } from '@/components/common/ManagementStyles';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Surface({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      {...props}
      data-workspace
      className={cn(
        "max-[761px]:[:where(&:is([data-view='\ud1b5\ud569_\uac80\uc0c9'],_[data-view='\uc54c\ub9bc']))]:pt-6 max-[761px]:[:where(&:is([data-view='\ud1b5\ud569_\uac80\uc0c9'],_[data-view='\uc54c\ub9bc']))]:pr-4 max-[761px]:[:where(&:is([data-view='\ud1b5\ud569_\uac80\uc0c9'],_[data-view='\uc54c\ub9bc']))]:pb-6 max-[761px]:[:where(&:is([data-view='\ud1b5\ud569_\uac80\uc0c9'],_[data-view='\uc54c\ub9bc']))]:pl-4 max-[1101px]:[:where(&)]:pt-2 max-[1101px]:[:where(&)]:pr-2 max-[1101px]:[:where(&)]:pb-2 max-[1101px]:[:where(&)]:pl-2 print:[:where(&)]:block print:[:where(&)]:bg-white print:[:where(&)]:pt-0 print:[:where(&)]:pr-0 print:[:where(&)]:pb-0 print:[:where(&)]:pl-0",
        "[&:is([data-view='통합_검색'],_[data-view='알림'])]:pt-6 [&:is([data-view='통합_검색'],_[data-view='알림'])]:pr-9 [&:is([data-view='통합_검색'],_[data-view='알림'])]:pb-10 [&:is([data-view='통합_검색'],_[data-view='알림'])]:pl-9 [&:is([data-view='통합_검색'],_[data-view='알림'])_>_h1]:hidden [&:is([data-view='통합_검색'],_[data-view='알림'])_button:focus-visible]:[outline:2px_solid_#18181b] [&:is([data-view='통합_검색'],_[data-view='알림'])_button:focus-visible]:[outline-offset:2px] [&:is([data-view='통합_검색'],_[data-view='알림'])_a:focus-visible]:[outline:2px_solid_#18181b] [&:is([data-view='통합_검색'],_[data-view='알림'])_a:focus-visible]:[outline-offset:2px]",
        assistantSurfaceClassName,
        managementSurfaceClassName,
        '[&:is([data-view=템플릿],[data-view=블록])>h1]:mt-0 [&:is([data-view=템플릿],[data-view=블록])>h1]:mx-0 [&:is([data-view=템플릿],[data-view=블록])>h1]:mb-2',
        '[:where(&)]:min-w-0 [:where(&)]:block',
        "[:where(&[data-view='문서_작성'])]:mt-[-32px] [:where(&[data-view='문서_작성'])]:mr-[-32px] [:where(&[data-view='문서_작성'])]:mb-[-32px] [:where(&[data-view='문서_작성'])]:ml-[-32px]",
        "max-[1101px]:[:where(&[data-view='문서_작성'])]:[margin:0]",
        "min-[1101px]:max-[1441px]:[:where(&[data-view='문서_작성'])]:mt-0 min-[1101px]:max-[1441px]:[:where(&[data-view='문서_작성'])]:mr-0 min-[1101px]:max-[1441px]:[:where(&[data-view='문서_작성'])]:mb-0 min-[1101px]:max-[1441px]:[:where(&[data-view='문서_작성'])]:ml-0 min-[1101px]:max-[1441px]:[:where(&[data-view='문서_작성'])]:[margin:0] min-[1101px]:max-[1441px]:[:where(&[data-view='문서_작성'])]:[flex:0_0_100vh] min-[1101px]:max-[1441px]:[:where(&[data-view='문서_작성'])]:min-h-0 min-[1101px]:max-[1441px]:[:where(&[data-view='문서_작성'])]:h-[100vh] min-[1101px]:max-[1441px]:[:where(&[data-view='문서_작성'])]:flex min-[1101px]:max-[1441px]:[:where(&[data-view='문서_작성'])]:flex-col min-[1101px]:max-[1441px]:[:where(&[data-view='문서_작성'])]:overflow-hidden",
        "min-[1441px]:[:where(&[data-view='문서_작성'])]:mt-0 min-[1441px]:[:where(&[data-view='문서_작성'])]:mr-0 min-[1441px]:[:where(&[data-view='문서_작성'])]:mb-0 min-[1441px]:[:where(&[data-view='문서_작성'])]:ml-0 min-[1441px]:[:where(&[data-view='문서_작성'])]:[flex:0_0_100vh] min-[1441px]:[:where(&[data-view='문서_작성'])]:min-h-0 min-[1441px]:[:where(&[data-view='문서_작성'])]:h-[100vh] min-[1441px]:[:where(&[data-view='문서_작성'])]:flex min-[1441px]:[:where(&[data-view='문서_작성'])]:flex-col min-[1441px]:[:where(&[data-view='문서_작성'])]:overflow-hidden",
        "[:where(&[data-view='문서_열람'])]:mt-[-32px] [:where(&[data-view='문서_열람'])]:mr-[-32px] [:where(&[data-view='문서_열람'])]:mb-[-32px] [:where(&[data-view='문서_열람'])]:ml-[-32px]",
        "max-[1441px]:[:where(&[data-view='문서_열람'])]:[margin:0]",
        "[:where(&[data-view='오목이'])]:mt-[-32px] [:where(&[data-view='오목이'])]:mr-[-32px] [:where(&[data-view='오목이'])]:mb-[-32px] [:where(&[data-view='오목이'])]:ml-[-32px]",
        "max-[1441px]:[:where(&[data-view='오목이'])]:[margin:0]",
        "[:where(&[data-view='문서_작성']_>_h1)]:absolute [:where(&[data-view='문서_작성']_>_h1)]:[clip-path:inset(50%)] [:where(&[data-view='문서_작성']_>_h1)]:w-[1px] [:where(&[data-view='문서_작성']_>_h1)]:h-[1px] [:where(&[data-view='문서_작성']_>_h1)]:overflow-hidden",
        "[:where(&[data-view='문서_열람']_>_h1)]:absolute [:where(&[data-view='문서_열람']_>_h1)]:[clip-path:inset(50%)] [:where(&[data-view='문서_열람']_>_h1)]:w-[1px] [:where(&[data-view='문서_열람']_>_h1)]:h-[1px] [:where(&[data-view='문서_열람']_>_h1)]:overflow-hidden",
        "[:where(&[data-view='오목이']_>_h1)]:[margin:0] [:where(&[data-view='오목이']_>_h1)]:pt-0 [:where(&[data-view='오목이']_>_h1)]:pr-0 [:where(&[data-view='오목이']_>_h1)]:pb-0 [:where(&[data-view='오목이']_>_h1)]:pl-0 [:where(&[data-view='오목이']_>_h1)]:text-xl [:where(&[data-view='오목이']_>_h1)]:absolute [:where(&[data-view='오목이']_>_h1)]:[clip-path:inset(50%)] [:where(&[data-view='오목이']_>_h1)]:w-[1px] [:where(&[data-view='오목이']_>_h1)]:h-[1px] [:where(&[data-view='오목이']_>_h1)]:mt-0 [:where(&[data-view='오목이']_>_h1)]:mr-0 [:where(&[data-view='오목이']_>_h1)]:mb-0 [:where(&[data-view='오목이']_>_h1)]:ml-0 [:where(&[data-view='오목이']_>_h1)]:overflow-hidden",
        "[:where(&[data-view='통합_검색']_h1)]:text-xl [:where(&[data-view='통합_검색']_h1)]:text-muted-foreground",
        '[:where(&_*)]:min-w-0',
        '[:where(&_a)]:text-[inherit]',
        '[:where(&_h1)]:text-4xl [:where(&_h1)]:leading-[1.2] [:where(&_h1)]:font-extrabold [:where(&_h1)]:[letter-spacing:-0.02em] [:where(&_h1)]:mt-3 [:where(&_h1)]:mr-0 [:where(&_h1)]:mb-6 [:where(&_h1)]:ml-0',
        'max-[601px]:[:where(&_h1)]:text-3xl',
        '[:where(&_h2)]:text-lg',
        '[:where(&_h3)]:text-base',
        '[:where(&_p)]:leading-[1.65]',
        '[:where(&_button:not([data-slot]))]:inline-flex [:where(&_button:not([data-slot]))]:items-center [:where(&_button:not([data-slot]))]:justify-center [:where(&_button:not([data-slot]))]:min-h-9.5 [:where(&_button:not([data-slot]))]:pt-[7px] [:where(&_button:not([data-slot]))]:pr-3.5 [:where(&_button:not([data-slot]))]:pb-[7px] [:where(&_button:not([data-slot]))]:pl-3.5 [:where(&_button:not([data-slot]))]:[border:1px_solid_var(--pb-border)] [:where(&_button:not([data-slot]))]:rounded-[10px] [:where(&_button:not([data-slot]))]:bg-white [:where(&_button:not([data-slot]))]:text-foreground [:where(&_button:not([data-slot]))]:[font:inherit] [:where(&_button:not([data-slot]))]:cursor-pointer [:where(&_button:not([data-slot]))]:no-underline',
        '[:where(&_button:not([data-slot]):hover)]:bg-muted',
        '[:where(&_button:not([data-slot]):disabled)]:[opacity:0.48] [:where(&_button:not([data-slot]):disabled)]:cursor-default',
        "[:where(&_input:not([data-slot]):not([type='checkbox']):not([type='radio']))]:[font:inherit] [:where(&_input:not([data-slot]):not([type='checkbox']):not([type='radio']))]:max-w-full [:where(&_input:not([data-slot]):not([type='checkbox']):not([type='radio']))]:pt-2.5 [:where(&_input:not([data-slot]):not([type='checkbox']):not([type='radio']))]:pr-3 [:where(&_input:not([data-slot]):not([type='checkbox']):not([type='radio']))]:pb-2.5 [:where(&_input:not([data-slot]):not([type='checkbox']):not([type='radio']))]:pl-3 [:where(&_input:not([data-slot]):not([type='checkbox']):not([type='radio']))]:rounded-[10px] [:where(&_input:not([data-slot]):not([type='checkbox']):not([type='radio']))]:[border:1px_solid_var(--pb-border)] [:where(&_input:not([data-slot]):not([type='checkbox']):not([type='radio']))]:bg-white [:where(&_input:not([data-slot]):not([type='checkbox']):not([type='radio']))]:text-[inherit]",
        '[:where(&_select:not([data-slot]))]:[font:inherit] [:where(&_select:not([data-slot]))]:max-w-full [:where(&_select:not([data-slot]))]:pt-2.5 [:where(&_select:not([data-slot]))]:pr-3 [:where(&_select:not([data-slot]))]:pb-2.5 [:where(&_select:not([data-slot]))]:pl-3 [:where(&_select:not([data-slot]))]:rounded-[10px] [:where(&_select:not([data-slot]))]:[border:1px_solid_var(--pb-border)] [:where(&_select:not([data-slot]))]:bg-white [:where(&_select:not([data-slot]))]:text-[inherit]',
        '[:where(&_textarea:not([data-slot]))]:[font:inherit] [:where(&_textarea:not([data-slot]))]:max-w-full [:where(&_textarea:not([data-slot]))]:pt-2.5 [:where(&_textarea:not([data-slot]))]:pr-3 [:where(&_textarea:not([data-slot]))]:pb-2.5 [:where(&_textarea:not([data-slot]))]:pl-3 [:where(&_textarea:not([data-slot]))]:rounded-[10px] [:where(&_textarea:not([data-slot]))]:[border:1px_solid_var(--pb-border)] [:where(&_textarea:not([data-slot]))]:bg-white [:where(&_textarea:not([data-slot]))]:text-[inherit] [:where(&_textarea:not([data-slot]))]:w-full [:where(&_textarea:not([data-slot]))]:min-h-27.5 [:where(&_textarea:not([data-slot]))]:resize-y',
        "[:where(&_input:not([data-slot])[type='checkbox'])]:[accent-color:var(--pb-brand)]",
        '[:where(&_small)]:text-muted-foreground',
        '[:where(&_table)]:w-full [:where(&_table)]:border-collapse [:where(&_table)]:text-left',
        '[:where(&_td)]:pt-3 [:where(&_td)]:pr-2 [:where(&_td)]:pb-3 [:where(&_td)]:pl-2 [:where(&_td)]:[border-bottom:1px_solid_var(--pb-border-subtle)]',
        '[:where(&_th)]:pt-3 [:where(&_th)]:pr-2 [:where(&_th)]:pb-3 [:where(&_th)]:pl-2 [:where(&_th)]:[border-bottom:1px_solid_var(--pb-border-subtle)] [:where(&_th)]:text-xs [:where(&_th)]:text-muted-foreground',
        '[:where(&_dialog)]:w-[min(480px,_90vw)] [:where(&_dialog)]:[border:0] [:where(&_dialog)]:rounded-[18px] [:where(&_dialog)]:pt-7 [:where(&_dialog)]:pr-7 [:where(&_dialog)]:pb-7 [:where(&_dialog)]:pl-7 [:where(&_dialog)]:[box-shadow:var(--pb-modal-shadow)] [:where(&_dialog)]:text-foreground',
        'print:[:where(&_dialog)]:hidden!',
        '[:where(&_dialog::backdrop)]:[background:var(--pb-overlay)]',
        'print:[:where(&_main)]:pt-0 print:[:where(&_main)]:pr-0 print:[:where(&_main)]:pb-0 print:[:where(&_main)]:pl-0',
        "[:where(&_[data-slot='tabpanel'][hidden])]:hidden",
        "[:where(&[data-view='스페이스_설정']_form_>_button[type='submit'])]:flex [:where(&[data-view='스페이스_설정']_form_>_button[type='submit'])]:ml-auto",
        "[:where(&_[data-slot='tabs-content'][hidden])]:hidden",
        "[:where(&[data-view='구성원']_td_select)]:min-h-6 [:where(&[data-view='구성원']_td_select)]:pt-0.5 [:where(&[data-view='구성원']_td_select)]:pr-2 [:where(&[data-view='구성원']_td_select)]:pb-0.5 [:where(&[data-view='구성원']_td_select)]:pl-2 [:where(&[data-view='구성원']_td_select)]:[border:0] [:where(&[data-view='구성원']_td_select)]:bg-muted",
        "[:where(&[data-view='통합_검색']_>_h1)]:absolute [:where(&[data-view='통합_검색']_>_h1)]:[clip-path:inset(50%)] [:where(&[data-view='통합_검색']_>_h1)]:w-[1px] [:where(&[data-view='통합_검색']_>_h1)]:h-[1px] [:where(&[data-view='통합_검색']_>_h1)]:pt-0 [:where(&[data-view='통합_검색']_>_h1)]:pr-0 [:where(&[data-view='통합_검색']_>_h1)]:pb-0 [:where(&[data-view='통합_검색']_>_h1)]:pl-0 [:where(&[data-view='통합_검색']_>_h1)]:mt-0 [:where(&[data-view='통합_검색']_>_h1)]:mr-0 [:where(&[data-view='통합_검색']_>_h1)]:mb-0 [:where(&[data-view='통합_검색']_>_h1)]:ml-0 [:where(&[data-view='통합_검색']_>_h1)]:overflow-hidden",
        "min-[1101px]:[:where(&[data-view='스페이스_설정']_form:has(.workspaceSpaceColorPickerPicker))]:grid min-[1101px]:[:where(&[data-view='스페이스_설정']_form:has(.workspaceSpaceColorPickerPicker))]:[grid-template-columns:2fr_1fr] min-[1101px]:[:where(&[data-view='스페이스_설정']_form:has(.workspaceSpaceColorPickerPicker))]:gap-[0_12px]",
        "min-[1101px]:[:where(&[data-view='스페이스_설정']_form:has(.workspaceSpaceColorPickerPicker)_>_:not(.field))]:[grid-column:1/-1]",
        className,
      )}
    />
  );
}
