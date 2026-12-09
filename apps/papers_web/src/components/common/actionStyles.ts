import { resolveStyles } from '@/lib/styles/resolve-styles';
// Shared action rows retain their existing form-specific layout rules.
const styles = {
  actions:
    '[.templateComposerMeta_&]:mt-auto [.memberInviteForm_&]:grid [.memberInviteForm_&]:[grid-template-columns:1fr_1.9fr] [.memberInviteForm_&]:gap-2.5 [.memberInviteForm_&]:mt-0 [.memberInviteForm_&]:mr-0 [.memberInviteForm_&]:mb-0 [.memberInviteForm_&]:ml-0 [.memberInviteForm_&_button]:h-12.5 [.memberInviteForm_&_button]:rounded-[12px] [[data-workspace]_.accountForm_&]:mt-7 [[data-workspace]_.accountForm_&]:mr-0 [[data-workspace]_.accountForm_&]:mb-0 [[data-workspace]_.accountForm_&]:ml-0 [[data-workspace]_.accountForm_&]:gap-2.5 [[data-workspace]_.accountForm_&]:justify-end [[data-workspace]_.accountForm_&_button]:h-11 [[data-workspace]_.accountForm_&_button]:rounded-[12px] [[data-workspace]_.accountForm_&_button]:shadow-none [[data-workspace]_.accountForm_&_button]:min-w-14.5 [[data-workspace]_.accountForm-general_&]:mt-2.5 [[data-workspace]_.accountForm-profile_&]:mt-7.5',
};
export function actionClassNames(value = 'actions') {
  return resolveStyles(value, styles);
}
