import { utilityOnly } from '@/lib/styles/recipe-markers';
import { resolveStyles } from '@/lib/styles/resolve-styles';
// Static Tailwind utilities for the domain’s component and state markers.
const styles: Record<string, string> = {
  accountFlow:
    '[&]:max-w-[var(--pb-size-420)] [&_strong]:flex [&_strong]:items-center [&_strong]:gap-3 [&_strong]:text-[length:var(--pb-font-24)] [&_h1]:text-[length:var(--pb-font-32)] [&_h1]:leading-[1.3] [&_h1]:mt-7 [&_h1]:mr-0 [&_h1]:mb-3 [&_h1]:ml-0 [&_h1]:[letter-spacing:-0.02em] max-[761px]:[&_h1]:text-[length:var(--pb-font-28)] [&_form]:grid [&_form]:gap-6 [&_form]:mt-6 [&_form]:mr-0 [&_form]:mb-6 [&_form]:ml-0 [&_footer]:text-center [&_footer]:mt-6 [&_footer]:text-[length:var(--pb-font-13)] [&_footer]:text-muted-foreground',
  notice:
    '[.accountFlow_&]:bg-muted [.accountFlow_&]:pt-4 [.accountFlow_&]:pr-4 [.accountFlow_&]:pb-4 [.accountFlow_&]:pl-4 [.accountFlow_&]:rounded-[12px] [.verifyEmailPageContent_&]:pt-4 [.verifyEmailPageContent_&]:pr-4 [.verifyEmailPageContent_&]:pb-4 [.verifyEmailPageContent_&]:pl-4 [.verifyEmailPageContent_&]:bg-muted [.verifyEmailPageContent_&]:rounded-[12px] [.verifyEmailPageContent_&]:text-secondary-foreground',
  accountSteps:
    "[&]:flex [&]:items-center [&]:[list-style:none] [&]:pt-0 [&]:pr-0 [&]:pb-0 [&]:pl-0 [&]:[margin:var(--pb-size-24)_0] [&]:gap-[var(--pb-size-12)] [&_li]:flex [&_li]:items-center [&_li]:gap-[var(--pb-size-8)] [&_li]:text-[length:var(--pb-font-13)] [&_li]:text-muted-foreground [&_li:first-of-type]:[flex:1] [&_li:first-of-type]:text-foreground [&_li:first-of-type]:font-semibold [&_li:first-of-type::after]:[content:''] [&_li:first-of-type::after]:h-[1px] [&_li:first-of-type::after]:bg-border [&_li:first-of-type::after]:[flex:1] [&_b]:w-[var(--pb-size-28)] [&_b]:h-[var(--pb-size-28)] [&_b]:rounded-[50%] [&_b]:grid [&_b]:place-items-center [&_b]:bg-muted [&_li:first-of-type_b]:bg-primary [&_li:first-of-type_b]:text-background [&_[aria-current]_b]:bg-primary [&_[aria-current]_b]:text-background [&_li[aria-current]]:text-foreground [&_li[aria-current]]:font-semibold [&_li[aria-current]_>_b]:bg-primary [&_li[aria-current]_>_b]:text-white [&_li[aria-current='step']_>_b]:bg-primary [&_li[aria-current='step']_>_b]:text-[#fff] [&_li[aria-current='step']_>_b]:[-webkit-text-fill-color:#fff]",
  authLayout:
    '[&]:[--art-width:50%] [&]:fixed [&]:[inset:0] [&]:overflow-hidden max-[481px]:[&:has(.administratorSetup)]:[--art-width:0%] max-[761px]:[--art-width:16%]',
  authArt:
    "[&]:fixed [&]:left-0 [&]:bottom-0 [&]:h-[100vh] [&]:w-[var(--art-width)] [&]:overflow-hidden [&]:flex [&]:flex-col [&]:justify-end [&]:[background:linear-gradient(_to_top,_var(--pb-illustration-caption),_transparent_38.5%_),_var(--illustration,_url('/images/login.webp'))_center_/_cover_no-repeat_var(--pb-illustration-paper)] [&]:text-[#3b1c20] [&_h2]:text-[length:var(--pb-font-32)] [&_h2]:leading-[1.35] [&_h2]:[margin:0] max-[761px]:[&_h2]:hidden [&_p]:mb-0 [&_p]:text-[#6a4b4f] [&_p]:text-[length:var(--pb-font-14)] [&_p]:leading-[1.6] [&_p]:mt-4 max-[761px]:[&_p]:hidden max-[761px]:pt-0 max-[761px]:pr-0 max-[761px]:pb-0 max-[761px]:pl-0 min-[761px]:[padding:var(--pb-size-72)]",
  authContent:
    "[&]:absolute [&]:[inset:0_0_0_var(--art-width)] [&]:flex [&]:flex-col [&]:min-h-0 [&]:overflow-y-auto [&]:[overscroll-behavior-y:contain] [&]:[padding-block:var(--pb-size-24)] [&]:min-w-0 [&]:text-[length:var(--pb-font-14)] [&]:leading-[1.6] [&_>_*]:[flex:none] [&_>_*]:mt-auto [&_>_*]:mr-auto [&_>_*]:mb-auto [&_>_*]:ml-auto [&_>_*]:w-full [&_[data-slot='button'][type='submit']]:min-h-13 [&_[data-slot='input']]:shadow-none [&_[data-slot='input']]:[transition:border-color_120ms_ease] [&_[data-slot='input'][readonly]]:[background:#f8f8fa] [&_[data-slot='input'][readonly]]:text-muted-foreground [&_[data-slot='input']:focus]:[outline:2px_solid_#18181b] [&_[data-slot='input']:focus]:[outline-offset:2px] [&_[data-slot='input']:focus]:shadow-none [&_[data-slot='input'][aria-invalid='true']]:[border-color:#b45317] [&_[data-slot='button']]:min-h-13 [&_[data-slot='button']]:rounded-[14px] [&_[data-slot='button']]:text-[length:var(--pb-font-14)] [&_[data-slot='button']]:shadow-none [&_[data-slot='button']]:[transition:color_120ms_ease,_background-color_120ms_ease,_border-color_120ms_ease] [&_[data-slot='button'][data-variant='default']:hover:not(:disabled)]:[background:#6a1a28] [&_[data-slot='button'][data-variant='default']:active:not(:disabled)]:[background:#591523] [&_[data-slot='button'][data-variant='default']:active:not(:disabled)]:[transition-duration:80ms] [&_[data-slot='button']:disabled]:[background:#f2f2f4] [&_[data-slot='button']:disabled]:text-[#a1a1aa] [&_[data-slot='button']:disabled]:[opacity:1] [&_[data-slot='button']:disabled]:cursor-default [&_:is(button,_a,_input[type='checkbox']):focus-visible]:[outline:2px_solid_#18181b] [&_:is(button,_a,_input[type='checkbox']):focus-visible]:[outline-offset:2px] [&_:is(button,_a,_input[type='checkbox']):focus-visible]:shadow-none [&_input[type='checkbox']]:[appearance:none] [&_input[type='checkbox']]:w-5 [&_input[type='checkbox']]:h-5 [&_input[type='checkbox']]:[flex:0_0_20px] [&_input[type='checkbox']]:[border:1px_solid_#d4d4d8] [&_input[type='checkbox']]:rounded-[6px] [&_input[type='checkbox']]:bg-white [&_input[type='checkbox']]:mt-0 [&_input[type='checkbox']]:mr-0 [&_input[type='checkbox']]:mb-0 [&_input[type='checkbox']]:ml-0 [&_input[type='checkbox']:checked]:bg-primary [&_input[type='checkbox']:checked]:border-primary [&_input[type='checkbox']:checked]:[background-image:url(\"data:image/svg+xml,%3Csvg_xmlns='http://www.w3.org/2000/svg'_viewBox='0_0_24_24'_fill='none'_stroke='white'_stroke-width='3'_stroke-linecap='round'_stroke-linejoin='round'%3E%3Cpath_d='m6_12_4_4_8-8'/%3E%3C/svg%3E\")] max-[481px]:[&:has(.administratorSetup)]:[padding-inline:24px] max-[761px]:[padding-inline:var(--pb-size-12)] min-[761px]:[padding-inline:var(--pb-size-24)]",
  formField:
    "[&]:grid [&]:gap-[var(--pb-size-4)] [&]:relative [&]:pb-0 [&]:mb-2 [&_label]:text-[length:var(--pb-font-13)] [&_label]:font-semibold [&_small]:text-[length:var(--pb-font-12)] [&_small]:text-muted-foreground [&_small[role='alert']]:text-[var(--pb-warning)] [&_>_small]:absolute [&_>_small]:left-0 [&_>_small]:right-0 [&_>_small]:top-[calc(100%_+_4px)] [&_>_small]:h-6.5 [&_>_small]:mt-0 [&_>_small]:mr-0 [&_>_small]:mb-0 [&_>_small]:ml-0 [&_>_small]:text-[11px] [&_>_small]:leading-[13px]",
  loginForm:
    '[&]:w-full [&]:max-w-[var(--pb-size-420)] [&]:grid [&]:gap-[var(--pb-size-20)] [&_header_strong]:flex [&_header_strong]:items-center [&_header_strong]:gap-[var(--pb-size-12)] [&_header_strong]:text-[length:var(--pb-font-24)] [&_h1]:text-[length:var(--pb-font-32)] [&_h1]:font-extrabold [&_h1]:[letter-spacing:-0.02em] [&_h1]:leading-[1.3] [&_h1]:[margin:var(--pb-size-28)_0_var(--pb-size-4)] max-[761px]:[&_h1]:text-[length:var(--pb-font-28)] [&_header_p]:text-muted-foreground [&_header_p]:[margin:0] [&_footer]:text-muted-foreground [&_footer]:[margin:0] [&_footer]:text-center [&_footer]:text-[length:var(--pb-font-13)] [&_footer]:mt-[var(--pb-size-8)] [&_header]:mb-[var(--pb-size-8)]',
  loginOptions:
    '[&]:flex [&]:items-center [&]:justify-between [&]:gap-[var(--pb-size-8)] [&]:flex-wrap [&]:text-[length:var(--pb-font-13)] [&]:[padding:var(--pb-size-8)_0]',
  loginSpinner:
    '[&]:inline-block [&]:w-3.5 [&]:h-3.5 [&]:[border:var(--pb-size-2)_solid_currentColor] [&]:[border-right-color:transparent] [&]:rounded-[50%] [&]:[vertical-align:middle]',
  loginError: '[&]:[margin:0] [&]:text-[var(--pb-warning)]',
  signupPageArt: "[&]:[--illustration:url('/images/signup.webp')]",
  signupPageForm:
    '[&]:w-full [&]:max-w-[var(--pb-size-420)] [&]:grid [&]:gap-[var(--pb-size-16)] [&_header_strong]:flex [&_header_strong]:items-center [&_header_strong]:gap-[var(--pb-size-12)] [&_header_strong]:text-[length:var(--pb-font-24)] [&_h1]:text-[length:var(--pb-font-32)] [&_h1]:leading-[1.3] [&_h1]:[margin:0] [&_h1]:[letter-spacing:-0.02em] max-[761px]:[&_h1]:text-[length:var(--pb-font-28)] [&_header_p]:[margin:var(--pb-size-4)_0] [&_header_p]:text-muted-foreground [&_footer]:text-center [&_footer]:text-[length:var(--pb-font-13)] [&_footer]:text-muted-foreground [&_footer]:mt-[var(--pb-size-8)] [&_nav]:text-center [&_nav]:text-[length:var(--pb-font-13)] [&_nav]:text-muted-foreground [&_nav]:[margin:var(--pb-size-12)_0_var(--pb-size-8)] [&_nav_a]:text-secondary-foreground [&_nav_a]:underline',
  signupPageAgreements:
    '[&]:[margin:var(--pb-size-8)_0] [&]:[padding:var(--pb-size-16)_0_0] [&]:[border:0] [&]:[border-top:1px_solid_var(--pb-border)] [&]:grid [&]:gap-[var(--pb-size-20)] [&_label]:flex [&_label]:items-center [&_label]:gap-[var(--pb-size-8)] [&_label]:text-[length:var(--pb-font-13)] [&_input]:w-[var(--pb-size-20)] [&_input]:h-[var(--pb-size-20)] [&_input]:[margin:0] [&_input]:[accent-color:var(--pb-brand)]',
  verifyEmailPageArt: "[&]:[--illustration:url('/images/signup.webp')]",
  verifyEmailPageContent:
    '[&]:w-full [&]:max-w-[var(--pb-size-420)] [&]:grid [&]:gap-6 [&_strong]:flex [&_strong]:items-center [&_strong]:gap-[var(--pb-size-12)] [&_strong]:text-[length:var(--pb-font-24)] [&_h1]:text-[length:var(--pb-font-32)] [&_h1]:mt-6 [&_h1]:mr-0 [&_h1]:mb-3 [&_h1]:ml-0 [&_h1]:leading-[1.3] [&_h1]:[letter-spacing:-0.02em] max-[761px]:[&_h1]:text-[length:var(--pb-font-28)] [&_p]:text-secondary-foreground [&_>_a]:text-center [&_header_p]:mt-0 [&_header_p]:mr-0 [&_header_p]:mb-0 [&_header_p]:ml-0 [&_header_p]:text-muted-foreground [&_header_p]:leading-[1.7] [&_header_b]:text-foreground',
  onboardingArt: "[&]:[--illustration:url('/images/signup.webp')]",
  onboardingContent:
    '[&]:max-w-[var(--pb-size-420)] [&_strong]:flex [&_strong]:items-center [&_strong]:gap-[var(--pb-size-12)] [&_strong]:text-[length:var(--pb-font-24)] [&_h1]:text-[length:var(--pb-font-32)] [&_h1]:leading-[1.3] [&_h1]:[letter-spacing:-0.02em] [&_h1]:[margin:0] max-[761px]:[&_h1]:text-[length:var(--pb-font-28)] [&_header_strong_+_h1]:mt-[var(--pb-size-24)] [&_header_p]:[margin:var(--pb-size-8)_0_var(--pb-size-24)] [&_header_p]:text-muted-foreground [&_form]:grid [&_form]:gap-[var(--pb-size-24)]',
  companyPageSizes:
    '[&]:[border:0] [&]:[margin:0] [&]:pt-0 [&]:pr-0 [&]:pb-0 [&]:pl-0 [&]:min-w-0 [&_legend]:text-[length:var(--pb-font-13)] [&_legend]:font-semibold [&_legend]:pt-0 [&_legend]:pr-0 [&_legend]:pb-0 [&_legend]:pl-0 [&_legend]:mb-[var(--pb-size-4)] [&_div]:flex [&_div]:bg-muted [&_div]:rounded-[var(--pb-size-12)] [&_div]:[padding:var(--pb-size-4)] [&_div]:min-h-[var(--pb-size-48)] [&_label]:[flex:1] [&_label]:relative [&_label]:grid [&_label]:place-items-center [&_label]:text-[length:var(--pb-font-13)] [&_label]:cursor-pointer [&_label]:text-center [&_label]:rounded-[var(--pb-size-8)] [&_input]:absolute [&_input]:[opacity:0] [&_label:has(:checked)]:bg-background [&_label:has(:checked)]:font-semibold [&_label:has(:focus-visible)]:[outline:2px_solid_var(--pb-text-primary)]',
  companyPageNotice:
    '[&]:[padding:var(--pb-size-16)] [&]:[margin:0] [&]:rounded-[var(--pb-size-12)] [&]:text-[length:var(--pb-font-13)] [&]:[background:var(--pb-onboarding-note)] [&]:text-[var(--pb-text-tertiary)]',
  spacePageSkip:
    '[&]:[justify-self:center] [&]:[border:0] [&]:bg-transparent [&]:text-[var(--pb-text-tertiary)] [&]:cursor-pointer [&]:[padding:var(--pb-size-4)_var(--pb-size-12)] [&]:font-semibold [&:hover]:underline',
  'expired-icon':
    '[.accountFlow_&]:mt-6 [.accountFlow_&]:text-[var(--pb-warning)] [.accountFlow_&]:[background:var(--pb-rejected-bg)] [.accountFlow_&]:rounded-[18px] [.accountFlow_&]:[box-sizing:content-box] [.accountFlow_&]:pt-4 [.accountFlow_&]:pr-4 [.accountFlow_&]:pb-4 [.accountFlow_&]:pl-4 [.accountFlow_&]:block',
  passwordRules:
    "[&]:mt-0 [&]:mr-0 [&]:mb-0 [&]:ml-0 [&]:pt-0 [&]:pr-0 [&]:pb-0 [&]:pl-0 [&]:[list-style:none] [&]:text-[length:var(--pb-font-13)] [&]:text-muted-foreground [&_li]:flex [&_li]:items-center [&_li]:gap-2 [&_li]:mt-1 [&_li]:mr-0 [&_li]:mb-1 [&_li]:ml-0 [&_li]:text-[#a1a1aa] [&_li[data-met='true']]:text-secondary-foreground [&_li_>_span]:w-4.5 [&_li_>_span]:h-4.5 [&_li_>_span]:grid [&_li_>_span]:place-items-center [&_li_>_span]:[flex:0_0_18px] [&_li_>_span]:[border:1px_solid_#d4d4d8] [&_li_>_span]:rounded-[5px] [&_li_>_span_svg]:[opacity:0] [&_li[data-met='true']_>_span]:[border-color:#18181b] [&_li[data-met='true']_>_span]:[background:#18181b] [&_li[data-met='true']_>_span]:text-white [&_li[data-met='true']_svg]:[opacity:1]",
  authBrand:
    '[&]:inline-flex [&]:w-[fit-content] [&]:text-[inherit] [&]:no-underline [&_strong]:[font-family:var(--pb-font-serif)] [&_strong]:text-[length:var(--pb-font-24)] [&_strong]:leading-[32px]',
  authPassword:
    '[&]:relative [&_input]:pr-11.5 [&_button]:absolute [&_button]:right-2 [&_button]:top-[7px] [&_button]:w-8.5 [&_button]:h-8.5 [&_button]:grid [&_button]:place-items-center [&_button]:[border:0] [&_button]:rounded-[6px] [&_button]:bg-transparent [&_button]:text-muted-foreground [&_button]:cursor-pointer [&_button:hover]:[background:#f5f5f7]',
  authFormError:
    '[&]:text-[#b45317] [&]:text-[length:var(--pb-font-12)] [&]:mt-0 [&]:mr-0 [&]:mb-0 [&]:ml-0',
  authToast:
    '[.authContent_&]:fixed [.authContent_&]:z-[60] [.authContent_&]:bottom-6 [.authContent_&]:left-[calc(var(--art-width)_+_(100%_-_var(--art-width))_/_2)] [.authContent_&]:[transform:translateX(-50%)] [.authContent_&]:w-[max-content] [.authContent_&]:max-w-[calc(100%_-_var(--art-width)_-_32px)] [.authContent_&]:pt-3 [.authContent_&]:pr-4.5 [.authContent_&]:pb-3 [.authContent_&]:pl-4.5 [.authContent_&]:mt-0 [.authContent_&]:mr-0 [.authContent_&]:mb-0 [.authContent_&]:ml-0 [.authContent_&]:rounded-[12px] [.authContent_&]:[background:#18181b] [.authContent_&]:text-white [.authContent_&]:text-[length:var(--pb-font-13)] max-[761px]:[.authContent_&]:bottom-3',
  authDescription:
    '[.accountFlow_&]:mt-0 [.accountFlow_&]:mr-0 [.accountFlow_&]:mb-0 [.accountFlow_&]:ml-0 [.accountFlow_&]:text-muted-foreground [.accountFlow_&]:leading-[1.7]',
  authFootnote:
    '[.accountFlow_&]:mt-6 [.accountFlow_&]:mr-0 [.accountFlow_&]:mb-0 [.accountFlow_&]:ml-0 [.accountFlow_&]:text-[#a1a1aa] [.accountFlow_&]:text-center [.accountFlow_&]:text-[length:var(--pb-font-12)]',
  authInvitationCard:
    '[.accountFlow_&]:flex [.accountFlow_&]:items-center [.accountFlow_&]:gap-3.5 [.accountFlow_&]:mt-6 [.accountFlow_&]:pt-4.5 [.accountFlow_&]:pr-5 [.accountFlow_&]:pb-4.5 [.accountFlow_&]:pl-5 [.accountFlow_&]:rounded-[20px] [.accountFlow_&_>_span]:grid [.accountFlow_&_>_span]:place-items-center [.accountFlow_&_>_span]:w-12 [.accountFlow_&_>_span]:h-12 [.accountFlow_&_>_span]:[flex:0_0_48px] [.accountFlow_&_>_span]:rounded-[16px] [.accountFlow_&_>_span]:text-white [.accountFlow_&_>_span]:[background:#3f3f46] [.accountFlow_&_>_span]:font-bold [.accountFlow_&_p]:mt-0 [.accountFlow_&_p]:mr-0 [.accountFlow_&_p]:mb-0 [.accountFlow_&_p]:ml-0 [.accountFlow_&_p]:text-[length:var(--pb-font-13)] [.accountFlow_&_p]:text-muted-foreground',
  authExpiredActions:
    '[.accountFlow_&]:grid [.accountFlow_&]:gap-3 [.accountFlow_&]:mt-6',
  authAgreement:
    '[&]:flex [&]:items-center [&]:gap-2.5 [&]:text-[length:var(--pb-font-13)] [&_a]:text-secondary-foreground [&_a]:underline',
  authGamePicker: '[&]:relative',
  authGameOptions:
    "[&]:absolute [&]:[inset:calc(100%_+_4px)_0_auto] [&]:z-[10] [&]:bg-white [&]:[border:1px_solid_var(--pb-border)] [&]:rounded-[12px] [&]:pt-1.5 [&]:pr-1.5 [&]:pb-1.5 [&]:pl-1.5 [&]:[box-shadow:0_8px_24px_#18181b14] [&_small]:block [&_small]:pt-1.5 [&_small]:pr-2.5 [&_small]:pb-1.5 [&_small]:pl-2.5 [&_small]:text-[length:var(--pb-font-12)] [&_small]:text-muted-foreground [&_button]:block [&_button]:w-full [&_button]:pt-2.5 [&_button]:pr-2.5 [&_button]:pb-2.5 [&_button]:pl-2.5 [&_button]:rounded-[8px] [&_button]:[border:0] [&_button]:text-left [&_button]:bg-transparent [&_button]:text-[length:var(--pb-font-14)] [&_button[aria-selected='true']]:[background:#f5f5f7] [&_button:hover]:[background:#f5f5f7] [&_p]:mt-2 [&_p]:mr-2.5 [&_p]:mb-2 [&_p]:ml-2.5 [&_p]:text-[length:var(--pb-font-12)] [&_p]:text-muted-foreground",
  authGameSelected:
    '[&]:relative [&]:min-h-12 [&]:flex [&]:items-center [&]:justify-between [&]:gap-3 [&]:pt-0 [&]:pr-0 [&]:pb-0 [&]:pl-0 [&]:text-[length:var(--pb-font-14)] [&_button]:absolute [&_button]:right-2.5 [&_button]:top-2.5 [&_button]:grid [&_button]:place-items-center [&_button]:w-7 [&_button]:h-7 [&_button]:[border:0] [&_button]:rounded-[6px] [&_button]:bg-transparent [&_input]:pr-12',
  authRequired: '[&]:text-primary',
  agreementRow:
    '[.signupPageAgreements_&]:flex [.signupPageAgreements_&]:items-center [.signupPageAgreements_&]:gap-3 [.signupPageAgreements_&_label]:[flex:1] [.signupPageAgreements_&_label]:min-w-0 [.signupPageAgreements_&_label]:mt-0 [.signupPageAgreements_&_label]:mr-0 [.signupPageAgreements_&_label]:mb-0 [.signupPageAgreements_&_label]:ml-0',
  workspaceSpaceColorPickerPicker:
    '[&_fieldset:disabled_>_div]:[opacity:0.3] [&_fieldset:disabled_>_div]:[filter:grayscale(0.4)] [&_fieldset:disabled_input]:[cursor:not-allowed] [&_fieldset_>_small]:block [&_fieldset_>_small]:text-muted-foreground [&_fieldset_>_small]:text-[12px] [&_fieldset_>_small]:mt-2.5 [&_fieldset_>_div]:[transition:opacity_0.25s_ease,_filter_0.25s_ease]',
  signupEmailRow: '[&]:flex [&]:items-center [&]:relative [&_>_input]:pr-27',
  signupVerifyButton:
    "[&]:absolute [&]:right-1.5 [&]:min-w-22 [&]:h-9 [&]:inline-flex [&]:justify-center [&]:items-center [&]:gap-[5px] [&]:pt-0 [&]:pr-2.5 [&]:pb-0 [&]:pl-2.5 [&]:[border:0] [&]:rounded-[8px] [&]:[background:#f6e9ec] [&]:text-[#7e1e31] [&]:text-[length:var(--pb-font-12)] [&]:font-[650] [&]:whitespace-nowrap [&]:[transition:background_180ms_ease,_color_180ms_ease] [&:hover:not(:disabled)]:[background:#eed7dd] [&:disabled]:cursor-default [&:disabled]:text-[#8c8790] [&:disabled]:[background:#f4f4f6] [&[data-verified='true']]:text-[#178151] [&[data-verified='true']]:[background:#eaf7ef] [&:focus-visible]:[outline:2px_solid_var(--pb-brand)] [&:focus-visible]:[outline-offset:2px]",
  otpPage:
    '[&]:w-full [&]:max-w-110 [&]:pt-5 [&]:pr-0 [&]:pb-10 [&]:pl-0 max-[761px]:[&]:pt-3 max-[761px]:[&]:pr-2 max-[761px]:[&]:pb-6 max-[761px]:[&]:pl-2 [&_h1]:mt-0 [&_h1]:mr-0 [&_h1]:mb-3 [&_h1]:ml-0 [&_h1]:text-[clamp(26px,_2.3vw,_34px)] [&_h1]:leading-[1.35] [&_h1]:font-[750] [&_h1]:[letter-spacing:-0.045em] [&_h1]:text-[#18181b] [&_header_p]:mt-0 [&_header_p]:mr-0 [&_header_p]:mb-0 [&_header_p]:ml-0 [&_header_p]:text-[16px] [&_header_p]:leading-[1.65] [&_header_p]:text-[#71717a] [&_header_p]:[overflow-wrap:anywhere]',
  otpBack:
    '[&]:inline-flex [&]:items-center [&]:gap-2 [&]:min-h-11 [&]:mb-10 [&]:text-[#71717a] [&]:text-[length:var(--pb-font-13)] [&]:no-underline max-[761px]:[&]:mb-7 [&:hover]:text-[#18181b]',
  otpSymbol: '[&]:relative [&]:w-16 [&]:h-16 [&]:mb-6',
  otpEnvelope:
    "[&]:absolute [&]:[inset:4px] [&]:grid [&]:place-items-center [&]:rounded-[18px] [&]:[background:#f7eef0] [&]:text-[#7e1e31] [&]:[transition:opacity_120ms_ease] [&[data-hidden='true']]:[opacity:0] [@media(prefers-reduced-motion:_reduce)]:[&]:[transition:none]",
  otpSuccess:
    "[&]:absolute [&]:[inset:0] [&]:w-16 [&]:h-16 [&]:[opacity:0] [&]:text-[#16945e] [&_circle]:[stroke:currentColor] [&_circle]:[stroke-width:3.5] [&_circle]:[stroke-linecap:round] [&_circle]:[stroke-linejoin:round] [&_circle]:[stroke-dasharray:1] [&_circle]:[stroke-dashoffset:1] [&_path]:[stroke:currentColor] [&_path]:[stroke-width:3.5] [&_path]:[stroke-linecap:round] [&_path]:[stroke-linejoin:round] [&_path]:[stroke-dasharray:1] [&_path]:[stroke-dashoffset:1] [&[data-complete='true']]:[opacity:1] [@media(prefers-reduced-motion:_reduce)]:[&[data-complete='true']_circle]:[stroke-dashoffset:0] [@media(prefers-reduced-motion:_reduce)]:[&[data-complete='true']_path]:[stroke-dashoffset:0]",
  otpCircle: '[&]:[transform:rotate(-90deg)] [&]:[transform-origin:32px_32px]',
  otpForm: '[&]:mt-11 [&]:min-h-55 max-[761px]:[&]:mt-9',
  otpDigits:
    "[&]:grid [&]:[grid-template-columns:repeat(6,_minmax(0,_1fr))] [&]:gap-3.5 max-[761px]:[&]:gap-[9px] [&_input]:block [&_input]:w-full [&_input]:min-w-0 [&_input]:h-19 [&_input]:mt-0 [&_input]:mr-0 [&_input]:mb-0 [&_input]:ml-0 [&_input]:pt-0 [&_input]:pr-0 [&_input]:pb-3.5 [&_input]:pl-0 [&_input]:[border:0] [&_input]:[border-bottom:3px_solid_#d9dee2] [&_input]:rounded-0 [&_input]:[outline:none] [&_input]:bg-transparent [&_input]:text-[#18181b] [&_input]:[caret-color:var(--pb-brand)] [&_input]:[font-family:inherit] [&_input]:text-[38px] [&_input]:font-[750] [&_input]:[font-variant-numeric:tabular-nums] [&_input]:text-center [&_input]:shadow-none [&_input]:[transition:border-color_180ms_ease,_color_180ms_ease,_background_180ms_ease] max-[761px]:[&_input]:h-16 max-[761px]:[&_input]:text-[30px] [&_input:focus]:[border-color:#7e1e31] [&_input:disabled]:text-[#a1a1aa] [&_input:disabled]:[-webkit-text-fill-color:#a1a1aa] [&_input:disabled]:[opacity:1] [&_input:disabled]:cursor-default [&_input:disabled::selection]:bg-transparent [&[data-verified='true']_input]:[background:#f7f7f8] [&[data-verified='true']_input]:[border-color:#e4e4e7] [&[data-verified='true']_input]:rounded-[8px_8px_0_0] [&[data-invalid='true']_input]:text-[#dc3b4b] [&[data-invalid='true']_input]:[border-color:#e56873] [&[data-invalid='true']_input]:[background:#fff5f5] [&[data-invalid='true']_input]:rounded-[8px_8px_0_0] [@media(prefers-reduced-motion:_reduce)]:[&_input]:[transition:none]",
  otpFeedback:
    "[&]:min-h-12 [&]:pt-3.5 [&]:text-[length:var(--pb-font-12)] [&]:leading-[1.6] [&]:text-[#71717a] [&_[role='alert']]:text-[#c73546]",
  otpConfirmed: '[&]:text-[#178151]',
  otpChecking: '[&]:inline-flex [&]:items-center [&]:gap-1.5',
  otpActions:
    '[&]:flex [&]:flex-wrap [&]:gap-4 [&]:min-h-10 [&_button]:min-h-10 [&_button]:pt-0 [&_button]:pr-0 [&_button]:pb-0 [&_button]:pl-0 [&_button]:[border:none] [&_button]:[background:none] [&_button]:text-[#7e1e31] [&_button]:text-[13px] [&_button]:font-semibold [&_button:disabled]:text-[#8b8b95] [&_button:disabled]:cursor-default',
  otpLocal:
    '[&]:inline-block [&]:mt-4 [&]:text-[#71717a] [&]:text-[length:var(--pb-font-12)] [&]:[text-underline-offset:4px]',
  administratorSetup:
    "[.onboardingContent&]:w-full [.onboardingContent&]:max-w-110 [.onboardingContent&]:[padding-block:32px] [&_header_h1]:text-[26px] [&_header_h1]:mt-7 [&_header_h1]:leading-[1.4] max-[481px]:[&_header_h1]:text-[23px] [&_header_p]:text-[14px] [&_header_p]:leading-[1.7] [&_header_p]:mb-7 [&_form]:gap-5 [&_[data-slot='button']]:min-h-9.5 [&_[data-slot='button']]:h-auto [&_[data-slot='button']]:pt-[9px] [&_[data-slot='button']]:pr-3.5 [&_[data-slot='button']]:pb-[9px] [&_[data-slot='button']]:pl-3.5 [&_[data-slot='button']]:rounded-[9px] [&_[data-slot='button']]:text-[12px] [&_[data-slot='button']]:leading-[18px] [&_[data-slot='button']]:whitespace-normal [&_input]:min-h-10.5 [&_input]:h-10.5 [&_input]:text-[14px]",
  administratorSteps:
    "[&]:flex [&]:pt-0 [&]:pr-0 [&]:pb-7 [&]:pl-0 [&]:mt-0 [&]:mr-0 [&]:mb-7 [&]:ml-0 [&]:[border-bottom:1px_solid_#eee9eb] [&]:[list-style:none] [&_li]:relative [&_li]:[flex:1] [&_li]:flex [&_li]:flex-col [&_li]:items-center [&_li]:gap-[9px] [&_li]:text-[#84818a] [&_li]:text-[12px] [&_li]:leading-[18px] max-[481px]:[&_li]:text-[11px] [&_[data-active='true']]:text-[#7a1f2e] [&_[data-active='true']]:font-[650]",
  administratorStepNumber:
    "[&]:relative [&]:[isolation:isolate] [&]:grid [&]:place-items-center [&]:w-7 [&]:h-7 [&]:rounded-[50%] [&]:[background:#f3f2f5] [&]:text-[#77747e] [&]:font-[650] [.administratorSteps_[data-active='true']_&]:[background:#7a1f2e] [.administratorSteps_[data-active='true']_&]:text-white [.administratorSteps_[data-active='true']_&]:[box-shadow:0_0_0_4px_#f9eef1] [.administratorSteps_[data-done='true']_&]:[background:#f4e9ed] [.administratorSteps_[data-done='true']_&]:text-[#7a1f2e]",
  administratorStepArrow:
    '[&]:absolute [&]:top-1.5 [&]:right-[-8px] [&]:text-[#c0b7bc]',
  administratorSetupNotice:
    "[&_[data-slot='button']]:min-h-9.5 [&_[data-slot='button']]:h-auto [&_[data-slot='button']]:pt-[9px] [&_[data-slot='button']]:pr-3.5 [&_[data-slot='button']]:pb-[9px] [&_[data-slot='button']]:pl-3.5 [&_[data-slot='button']]:rounded-[9px] [&_[data-slot='button']]:text-[12px] [&_[data-slot='button']]:leading-[18px] [&_[data-slot='button']]:whitespace-normal",
  administratorConfirm:
    "[&_[data-slot='button']]:min-h-9.5 [&_[data-slot='button']]:h-auto [&_[data-slot='button']]:pt-[9px] [&_[data-slot='button']]:pr-3.5 [&_[data-slot='button']]:pb-[9px] [&_[data-slot='button']]:pl-3.5 [&_[data-slot='button']]:rounded-[9px] [&_[data-slot='button']]:text-[12px] [&_[data-slot='button']]:leading-[18px] [&_[data-slot='button']]:whitespace-normal [&]:max-w-[min(400px,_calc(100%_-_32px))] [&]:rounded-[18px] [&]:gap-3.5 [&]:pt-7 [&]:pr-7 [&]:pb-7 [&]:pl-7 [&_[data-slot='dialog-title']]:text-[18px] [&_[data-slot='dialog-title']]:leading-[1.5] [&_[data-slot='dialog-title']]:pr-4 [&_[data-slot='dialog-description']]:text-[13px] [&_[data-slot='dialog-description']]:leading-[1.7] [&_[data-slot='dialog-footer']]:mt-3 [&_[data-slot='dialog-footer']]:[flex-direction:row] [&_[data-slot='dialog-footer']]:justify-end",
  administratorSubmit:
    '[.administratorSetup_&]:w-auto [.administratorSetup_&]:mt-0 [.administratorSetup_&]:mr-0 [.administratorSetup_&]:mb-0 [.administratorSetup_&]:ml-0',
  administratorFormActions: '[&]:flex [&]:justify-end [&]:gap-2',
  administratorInviteCard:
    '[&]:pt-6 [&]:pr-6 [&]:pb-6 [&]:pl-6 [&]:[border:1px_solid_#e9e2e6] [&]:rounded-[18px] [&]:[background:linear-gradient(145deg,_#fdf9fa,_#fff_70%)] max-[481px]:[&]:pt-5 max-[481px]:[&]:pr-5 max-[481px]:[&]:pb-5 max-[481px]:[&]:pl-5',
  administratorCardHeading:
    '[&]:flex [&]:items-center [&]:justify-between [&]:mb-5',
  administratorStateIcon:
    '[&]:grid [&]:place-items-center [&]:w-10.5 [&]:h-10.5 [&]:rounded-[13px] [&]:text-[#7a1f2e] [&]:[background:#f4e7ec] [.administratorComplete_&]:text-[#21864f] [.administratorComplete_&]:[background:#e7f5ed] [.administratorComplete_&]:mb-5',
  administratorStatus:
    '[&]:text-[11px] [&]:font-semibold [&]:text-[#7a1f2e] [&]:[border:1px_solid_#e9d9df] [&]:rounded-[20px] [&]:pt-1 [&]:pr-[9px] [&]:pb-1 [&]:pl-[9px] [&]:[background:#fff]',
  administratorRecipient:
    '[&_h2]:mt-0 [&_h2]:mr-0 [&_h2]:mb-0 [&_h2]:ml-0 [&_h2]:text-[17px] [&_h2]:leading-[1.5] [&_h2]:font-[650] [&_h2]:[letter-spacing:-0.02em] max-[481px]:[&_h2]:text-[16px] [&_p]:mt-1.5 [&_p]:mr-0 [&_p]:mb-0 [&_p]:ml-0 [&_p]:text-[#625c66] [&_p]:text-[13px] [&_p]:leading-[1.6] [&_p]:[overflow-wrap:anywhere]',
  administratorComplete:
    '[&_h2]:mt-0 [&_h2]:mr-0 [&_h2]:mb-0 [&_h2]:ml-0 [&_h2]:text-[17px] [&_h2]:leading-[1.5] [&_h2]:font-[650] [&_h2]:[letter-spacing:-0.02em] [&_p]:mt-2.5 [&_p]:mr-0 [&_p]:mb-0 [&_p]:ml-0 [&_p]:text-[13px] [&_p]:leading-[1.7] [&_p]:text-[#71717a]',
  administratorExpiry:
    '[&]:flex [&]:items-center [&]:gap-1.5 [&]:mt-3.5 [&]:mr-0 [&]:mb-0 [&]:ml-0 [&]:text-[12px] [&]:text-[#817984]',
  administratorCardActions:
    '[&]:flex [&]:gap-2 [&]:mt-6 [&]:pt-4.5 [&]:[border-top:1px_solid_#eee8eb]',
  administratorLinkHint:
    '[&]:mt-4.5 [&]:mr-0 [&]:mb-2.5 [&]:ml-0 [&]:text-[12px] [&]:text-[#625c66] [&]:leading-[1.7]',
  administratorCopyRow:
    '[&]:flex [&]:items-center [&]:gap-2 [&_input]:min-w-0 [&_input]:[background:#fff] [&_input]:text-[12px] [&_button]:[flex:none]',
  administratorLinkNote:
    '[&]:mt-2 [&]:mr-0 [&]:mb-0 [&]:ml-0 [&]:text-[11px] [&]:text-[#817984] [&]:leading-[1.7]',
  administratorFooter:
    '[&]:flex [&]:justify-start [&]:mt-7 [&]:pt-5 [&]:[border-top:1px_solid_#eee9eb]',
  administratorError:
    '[&]:mb-4 [&]:text-[13px] [&]:leading-[1.7] [&]:text-[#a12f40] [&_button]:mt-2.5',
};

export function authClassNames(value: string | undefined) {
  return resolveStyles(value, styles, utilityOnly);
}
