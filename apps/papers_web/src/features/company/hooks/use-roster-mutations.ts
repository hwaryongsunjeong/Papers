'use client';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { ApiError } from '@/lib/api/client';
import { useApiMutation } from '@/lib/api/use-api-mutation';
import { toast } from '@/store/toast-store';
import {
  conflictMessage,
  inviteBatchRequest,
  isConflict,
  sendAsAccount,
  type RosterRequest,
} from '@/features/company/api/roster';
import {
  inviteBatchResultSchema,
  inviteEmailsSchema,
} from '@/features/company/schemas/roster';
import { inviteResultNotice } from '@/features/company/utils/roster';

/**
 * 구성원 편집·초대 다시 보내기·초대 취소에 쓰는 쓰기 하나.
 * 화면 전체가 같은 isPending을 보고 버튼을 막는다(예전 busy 상태).
 * 409(다른 곳에서 먼저 바뀜)면 목록을 새로 받고 onConflict로 대화상자를 닫은 뒤 토스트로 알린다.
 */
export function useRosterChange({
  accountId,
  rosterKey,
  onConflict,
}: {
  accountId: string;
  rosterKey: QueryKey;
  onConflict: () => void;
}) {
  const client = useQueryClient();
  return useApiMutation<RosterRequest>({
    mutationFn: async (request) => {
      try {
        return await sendAsAccount(accountId, request);
      } catch (error) {
        if (!isConflict(error)) throw error;
        await client.invalidateQueries({ queryKey: rosterKey });
        throw new ApiError(409, (error as ApiError).code, conflictMessage);
      }
    },
    invalidate: () => [rosterKey],
    errorToast: false,
    onError: (error) => {
      if (!isConflict(error)) return;
      onConflict();
      toast.error(error.message);
    },
  });
}

/** 초대 이메일 목록이 형식에 맞지 않을 때(서버에 보내기 전) */
export class InviteFormError extends Error {}

/**
 * 관리자 초대. 이메일 목록은 스키마로 검사하고, 같은 목록을 다시 보내면 같은 requestId를 써서
 * 서버가 중복 초대를 만들지 않게 한다. 오류는 대화상자 안에 보여 준다.
 */
export function useInviteBatch({
  accountId,
  companyId,
  rosterKey,
  operationRef,
}: {
  accountId: string;
  companyId: string;
  rosterKey: QueryKey;
  operationRef: { current: string | null };
}) {
  return useApiMutation({
    mutationFn: async (emails: string[]) => {
      const checked = inviteEmailsSchema.safeParse(emails);
      if (!checked.success)
        throw new InviteFormError(checked.error.issues[0].message);
      const body = emails.join(',');
      if (operationRef.current?.startsWith(body + '|') !== true)
        operationRef.current = body + '|' + crypto.randomUUID();
      return sendAsAccount(
        accountId,
        inviteBatchRequest(
          companyId,
          emails,
          operationRef.current.split('|')[1],
        ),
        inviteBatchResultSchema,
      );
    },
    invalidate: () => [rosterKey],
    errorToast: false,
    onSuccess: (result) => toast.success(inviteResultNotice(result.results)),
  });
}
