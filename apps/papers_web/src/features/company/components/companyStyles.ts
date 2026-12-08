import { utilityOnly } from '@/lib/styles/recipe-markers';
import { resolveStyles } from '@/lib/styles/resolve-styles';
// Static Tailwind utilities for the domain’s component and state markers.
const styles: Record<string, string> = {
  signupInviteNote:
    '[&]:mt-2 [&]:text-[#74717e] [&]:text-[length:var(--pb-font-13)] [&]:[word-break:keep-all]',
  inviteAlarm:
    '[&]:flex [&]:items-center [&]:gap-3.5 [&]:mb-4 [&]:pt-3.5 [&]:pr-4.5 [&]:pb-3.5 [&]:pl-4.5 [&]:[border:1px_solid_#ecd3d9] [&]:rounded-[18px] [&]:[background:#fdf5f6] [&_p]:grid [&_p]:gap-0.5 [&_p]:mt-0 [&_p]:mr-0 [&_p]:mb-0 [&_p]:ml-0 [&_p]:min-w-0 [&_p]:[flex:1] [&_small]:text-[#74717e] [&_small]:[overflow-wrap:anywhere] [&_>_span:first-child:not(.inviteAlarmIcon)]:[flex:1]',
  inviteAlarmIcon:
    '[&]:grid [&]:place-items-center [&]:[flex:none] [&]:w-10.5 [&]:h-10.5 [&]:rounded-[14px] [&]:[background:#7a1f32] [&]:text-white',
  inviteDialog:
    "[[data-slot='dialog-content']&]:w-[min(400px,_calc(100vw_-_24px))] [[data-slot='dialog-content']&]:max-w-[none] [[data-slot='dialog-content']&]:max-h-[100dvh] [[data-slot='dialog-content']&]:pt-0 [[data-slot='dialog-content']&]:pr-0 [[data-slot='dialog-content']&]:pb-0 [[data-slot='dialog-content']&]:pl-0 [[data-slot='dialog-content']&]:[border:0] [[data-slot='dialog-content']&]:bg-transparent [[data-slot='dialog-content']&]:shadow-none",
  inviteStage: '[&]:relative [&]:h-125 [&]:[perspective:900px]',
  inviteShake: '[&]:absolute [&]:[inset:0]',
  inviteFlight: '[&]:absolute [&]:[inset:0]',
  inviteEnvelope: '[&]:absolute [&]:right-3 [&]:bottom-5 [&]:left-3 [&]:h-55',
  inviteBack:
    '[&]:absolute [&]:[inset:0] [&]:rounded-[18px] [&]:[background:#6d1b2c] [&]:[box-shadow:0_26px_50px_rgb(20_8_12_/_35%)]',
  inviteFront:
    '[&]:absolute [&]:[inset:0] [&]:z-[2] [&]:rounded-[0_0_18px_18px] [&]:[background:linear-gradient(160deg,_#b9475c,_#8a2439)] [&]:[clip-path:polygon(0_34%,_50%_76%,_100%_34%,_100%_100%,_0_100%)] [&]:pointer-events-none',
  inviteFlap:
    '[&]:absolute [&]:[inset:0] [&]:z-0 [&]:h-32.5 [&]:[background:linear-gradient(#a93650,_#8d2a40)] [&]:[clip-path:polygon(0_0,_100%_0,_50%_100%)] [&]:[transform-origin:top] [&]:[transform:rotateX(180deg)]',
  invitePaper:
    '[&]:absolute [&]:z-[1] [&]:right-4.5 [&]:bottom-9 [&]:left-4.5 [&]:grid [&]:justify-items-center [&]:content-start [&]:gap-3 [&]:min-h-97.5 [&]:pt-6.5 [&]:pr-5 [&]:pb-37.5 [&]:pl-5 [&]:rounded-[16px] [&]:[background:linear-gradient(#fffdf8,_#fffdf8)_padding-box,_#ead9c4] [&]:[border:2px_solid_#ead9c4] [&]:[box-shadow:0_12px_30px_rgb(20_8_12_/_18%)] [&]:text-center [&]:text-[#242024] [&_h2]:mt-0 [&_h2]:mr-0 [&_h2]:mb-0 [&_h2]:ml-0 [&_h2]:text-[24px] [&_h2]:font-extrabold [&_h2]:leading-[1.35] [&_h2]:[overflow-wrap:anywhere] [&_p]:mt-0 [&_p]:mr-0 [&_p]:mb-0 [&_p]:ml-0 [&_p]:text-[#74717e] [&_p]:text-[13px] [&_p]:leading-[1.6] [&_p]:[word-break:keep-all]',
  inviteBadge:
    '[&]:inline-flex [&]:items-center [&]:gap-1.5 [&]:pt-[5px] [&]:pr-3 [&]:pb-[5px] [&]:pl-3 [&]:rounded-[999px] [&]:[background:#f8e6ea] [&]:text-[#7a1f32] [&]:text-[12px] [&]:font-bold',
  inviteError: '[.invitePaper_p&]:text-[#b42318]',
  inviteAccept:
    '[.invitePaper_&]:min-w-47.5 [.invitePaper_&]:[box-shadow:0_5px_0_#4f1120] [.invitePaper_&:active]:[box-shadow:0_1px_0_#4f1120] [.invitePaper_&:active]:[translate:0_4px]',
  inviteLater:
    '[&]:[border:0] [&]:[background:none] [&]:text-[#74717e] [&]:text-[12px] [&]:underline [&]:cursor-pointer',
  inviteStamp:
    '[&]:absolute [&]:top-4.5 [&]:right-1.5 [&]:pt-1.5 [&]:pr-3 [&]:pb-1.5 [&]:pl-3 [&]:[border:4px_double_#1f7a4d] [&]:rounded-[10px] [&]:[background:rgb(255_253_248_/_85%)] [&]:text-[#1f7a4d] [&]:text-[17px] [&]:font-[900] [&]:[transform:rotate(-12deg)]',
  inviteSeal:
    '[&]:absolute [&]:z-[5] [&]:top-24.5 [&]:left-[calc(50%_-_31px)] [&]:grid [&]:place-items-center [&]:w-15.5 [&]:h-15.5 [&]:[border:3px_solid_#e7b65c] [&]:rounded-[50%] [&]:[background:#fff4dc] [&]:[opacity:0] [&]:pointer-events-none',
  inviteTrail:
    '[&]:absolute [&]:top-[55%] [&]:left-[50%] [&]:w-3.5 [&]:h-2.5 [&]:rounded-[2px] [&]:[background:#fffdf8] [&]:[opacity:0] [&]:pointer-events-none',
  inviteSpark:
    '[&]:absolute [&]:top-[55%] [&]:left-[50%] [&]:w-3.5 [&]:h-2.5 [&]:rounded-[2px] [&]:[background:#fffdf8] [&]:[opacity:0] [&]:pointer-events-none [&:nth-of-type(3n)]:[background:#e7b65c] [&:nth-of-type(3n_+_1)]:[background:#e8879a] [&:nth-of-type(4n)]:w-[9px] [&:nth-of-type(4n)]:h-[9px] [&:nth-of-type(4n)]:rounded-[50%]',
  inviteSkip:
    '[&]:absolute [&]:top-0 [&]:right-0 [&]:pt-[7px] [&]:pr-3.5 [&]:pb-[7px] [&]:pl-3.5 [&]:[border:1px_solid_rgb(255_255_255_/_55%)] [&]:rounded-[999px] [&]:[background:rgb(0_0_0_/_35%)] [&]:text-white [&]:text-[12px] [&]:cursor-pointer',
};

export function companyClassNames(value: string | undefined) {
  return resolveStyles(value, styles, utilityOnly);
}
