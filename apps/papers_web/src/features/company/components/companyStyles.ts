import { utilityOnly } from '@/lib/styles/recipe-markers';
import { resolveStyles } from '@/lib/styles/resolve-styles';
// Static Tailwind utilities for the domain’s component and state markers.
const styles: Record<string, string> = {
  signupInviteNote:
    '[&]:mt-2 [&]:text-[#74717e] [&]:text-[13px] [&]:[word-break:keep-all]',
  inviteAlarm:
    '[&.inviteAlarm]:flex [&.inviteAlarm]:items-center [&.inviteAlarm]:gap-3.5 [&.inviteAlarm]:mb-4 [&.inviteAlarm]:pt-3.5 [&.inviteAlarm]:pr-4.5 [&.inviteAlarm]:pb-3.5 [&.inviteAlarm]:pl-4.5 [&.inviteAlarm]:[border:1px_solid_#ecd3d9] [&.inviteAlarm]:rounded-[18px] [&.inviteAlarm]:[background:#fdf5f6] [&.inviteAlarm_p]:grid [&.inviteAlarm_p]:gap-0.5 [&.inviteAlarm_p]:mt-0 [&.inviteAlarm_p]:mr-0 [&.inviteAlarm_p]:mb-0 [&.inviteAlarm_p]:ml-0 [&.inviteAlarm_p]:min-w-0 [&.inviteAlarm_p]:[flex:1] [&.inviteAlarm_small]:text-[#74717e] [&.inviteAlarm_small]:[overflow-wrap:anywhere] [&.inviteAlarm_>_span:first-child:not(.inviteAlarmIcon)]:[flex:1]',
  inviteAlarmIcon:
    '[&.inviteAlarmIcon]:grid [&.inviteAlarmIcon]:place-items-center [&.inviteAlarmIcon]:[flex:none] [&.inviteAlarmIcon]:w-10.5 [&.inviteAlarmIcon]:h-10.5 [&.inviteAlarmIcon]:rounded-[14px] [&.inviteAlarmIcon]:[background:#7a1f32] [&.inviteAlarmIcon]:text-white',
  inviteDialog:
    "[[data-slot='dialog-content']&.inviteDialog]:w-[min(400px,_calc(100vw_-_24px))] [[data-slot='dialog-content']&.inviteDialog]:max-w-[none] [[data-slot='dialog-content']&.inviteDialog]:max-h-[100dvh] [[data-slot='dialog-content']&.inviteDialog]:pt-0 [[data-slot='dialog-content']&.inviteDialog]:pr-0 [[data-slot='dialog-content']&.inviteDialog]:pb-0 [[data-slot='dialog-content']&.inviteDialog]:pl-0 [[data-slot='dialog-content']&.inviteDialog]:[border:0] [[data-slot='dialog-content']&.inviteDialog]:bg-transparent [[data-slot='dialog-content']&.inviteDialog]:shadow-none",
  inviteStage:
    '[&.inviteStage]:relative [&.inviteStage]:h-125 [&.inviteStage]:[perspective:900px]',
  inviteShake: '[&.inviteShake]:absolute [&.inviteShake]:[inset:0]',
  inviteFlight: '[&.inviteFlight]:absolute [&.inviteFlight]:[inset:0]',
  inviteEnvelope:
    '[&.inviteEnvelope]:absolute [&.inviteEnvelope]:right-3 [&.inviteEnvelope]:bottom-5 [&.inviteEnvelope]:left-3 [&.inviteEnvelope]:h-55',
  inviteBack:
    '[&.inviteBack]:absolute [&.inviteBack]:[inset:0] [&.inviteBack]:rounded-[18px] [&.inviteBack]:[background:#6d1b2c] [&.inviteBack]:[box-shadow:0_26px_50px_rgb(20_8_12_/_35%)]',
  inviteFront:
    '[&.inviteFront]:absolute [&.inviteFront]:[inset:0] [&.inviteFront]:z-[2] [&.inviteFront]:rounded-[0_0_18px_18px] [&.inviteFront]:[background:linear-gradient(160deg,_#b9475c,_#8a2439)] [&.inviteFront]:[clip-path:polygon(0_34%,_50%_76%,_100%_34%,_100%_100%,_0_100%)] [&.inviteFront]:pointer-events-none',
  inviteFlap:
    '[&.inviteFlap]:absolute [&.inviteFlap]:[inset:0] [&.inviteFlap]:z-0 [&.inviteFlap]:h-32.5 [&.inviteFlap]:[background:linear-gradient(#a93650,_#8d2a40)] [&.inviteFlap]:[clip-path:polygon(0_0,_100%_0,_50%_100%)] [&.inviteFlap]:[transform-origin:top] [&.inviteFlap]:[transform:rotateX(180deg)]',
  invitePaper:
    '[&.invitePaper]:absolute [&.invitePaper]:z-[1] [&.invitePaper]:right-4.5 [&.invitePaper]:bottom-9 [&.invitePaper]:left-4.5 [&.invitePaper]:grid [&.invitePaper]:justify-items-center [&.invitePaper]:content-start [&.invitePaper]:gap-3 [&.invitePaper]:min-h-97.5 [&.invitePaper]:pt-6.5 [&.invitePaper]:pr-5 [&.invitePaper]:pb-37.5 [&.invitePaper]:pl-5 [&.invitePaper]:rounded-[16px] [&.invitePaper]:[background:linear-gradient(#fffdf8,_#fffdf8)_padding-box,_#ead9c4] [&.invitePaper]:[border:2px_solid_#ead9c4] [&.invitePaper]:[box-shadow:0_12px_30px_rgb(20_8_12_/_18%)] [&.invitePaper]:text-center [&.invitePaper]:text-[#242024] [&.invitePaper_h2]:mt-0 [&.invitePaper_h2]:mr-0 [&.invitePaper_h2]:mb-0 [&.invitePaper_h2]:ml-0 [&.invitePaper_h2]:text-[24px] [&.invitePaper_h2]:font-extrabold [&.invitePaper_h2]:leading-[1.35] [&.invitePaper_h2]:[overflow-wrap:anywhere] [&.invitePaper_p]:mt-0 [&.invitePaper_p]:mr-0 [&.invitePaper_p]:mb-0 [&.invitePaper_p]:ml-0 [&.invitePaper_p]:text-[#74717e] [&.invitePaper_p]:text-[13px] [&.invitePaper_p]:leading-[1.6] [&.invitePaper_p]:[word-break:keep-all]',
  inviteBadge:
    '[&.inviteBadge]:inline-flex [&.inviteBadge]:items-center [&.inviteBadge]:gap-1.5 [&.inviteBadge]:pt-[5px] [&.inviteBadge]:pr-3 [&.inviteBadge]:pb-[5px] [&.inviteBadge]:pl-3 [&.inviteBadge]:rounded-[999px] [&.inviteBadge]:[background:#f8e6ea] [&.inviteBadge]:text-[#7a1f32] [&.inviteBadge]:text-[12px] [&.inviteBadge]:font-bold',
  inviteError: '[.invitePaper_p&.inviteError]:text-[#b42318]',
  inviteAccept:
    '[.invitePaper_&.inviteAccept]:min-w-47.5 [.invitePaper_&.inviteAccept]:[box-shadow:0_5px_0_#4f1120] [.invitePaper_&.inviteAccept:active]:[box-shadow:0_1px_0_#4f1120] [.invitePaper_&.inviteAccept:active]:[translate:0_4px]',
  inviteLater:
    '[&.inviteLater]:[border:0] [&.inviteLater]:[background:none] [&.inviteLater]:text-[#74717e] [&.inviteLater]:text-[12px] [&.inviteLater]:underline [&.inviteLater]:cursor-pointer',
  inviteStamp:
    '[&.inviteStamp]:absolute [&.inviteStamp]:top-4.5 [&.inviteStamp]:right-1.5 [&.inviteStamp]:pt-1.5 [&.inviteStamp]:pr-3 [&.inviteStamp]:pb-1.5 [&.inviteStamp]:pl-3 [&.inviteStamp]:[border:4px_double_#1f7a4d] [&.inviteStamp]:rounded-[10px] [&.inviteStamp]:[background:rgb(255_253_248_/_85%)] [&.inviteStamp]:text-[#1f7a4d] [&.inviteStamp]:text-[17px] [&.inviteStamp]:font-[900] [&.inviteStamp]:[transform:rotate(-12deg)]',
  inviteSeal:
    '[&.inviteSeal]:absolute [&.inviteSeal]:z-[5] [&.inviteSeal]:top-24.5 [&.inviteSeal]:left-[calc(50%_-_31px)] [&.inviteSeal]:grid [&.inviteSeal]:place-items-center [&.inviteSeal]:w-15.5 [&.inviteSeal]:h-15.5 [&.inviteSeal]:[border:3px_solid_#e7b65c] [&.inviteSeal]:rounded-[50%] [&.inviteSeal]:[background:#fff4dc] [&.inviteSeal]:[opacity:0] [&.inviteSeal]:pointer-events-none',
  inviteTrail:
    '[&.inviteTrail]:absolute [&.inviteTrail]:top-[55%] [&.inviteTrail]:left-[50%] [&.inviteTrail]:w-3.5 [&.inviteTrail]:h-2.5 [&.inviteTrail]:rounded-[2px] [&.inviteTrail]:[background:#fffdf8] [&.inviteTrail]:[opacity:0] [&.inviteTrail]:pointer-events-none',
  inviteSpark:
    '[&.inviteSpark]:absolute [&.inviteSpark]:top-[55%] [&.inviteSpark]:left-[50%] [&.inviteSpark]:w-3.5 [&.inviteSpark]:h-2.5 [&.inviteSpark]:rounded-[2px] [&.inviteSpark]:[background:#fffdf8] [&.inviteSpark]:[opacity:0] [&.inviteSpark]:pointer-events-none [&.inviteSpark:nth-of-type(3n)]:[background:#e7b65c] [&.inviteSpark:nth-of-type(3n_+_1)]:[background:#e8879a] [&.inviteSpark:nth-of-type(4n)]:w-[9px] [&.inviteSpark:nth-of-type(4n)]:h-[9px] [&.inviteSpark:nth-of-type(4n)]:rounded-[50%]',
  inviteSkip:
    '[&.inviteSkip]:absolute [&.inviteSkip]:top-0 [&.inviteSkip]:right-0 [&.inviteSkip]:pt-[7px] [&.inviteSkip]:pr-3.5 [&.inviteSkip]:pb-[7px] [&.inviteSkip]:pl-3.5 [&.inviteSkip]:[border:1px_solid_rgb(255_255_255_/_55%)] [&.inviteSkip]:rounded-[999px] [&.inviteSkip]:[background:rgb(0_0_0_/_35%)] [&.inviteSkip]:text-white [&.inviteSkip]:text-[12px] [&.inviteSkip]:cursor-pointer',
};

export function companyClassNames(value: string | undefined) {
  return resolveStyles(value, styles, utilityOnly);
}
