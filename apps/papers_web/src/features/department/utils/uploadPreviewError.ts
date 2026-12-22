import { V2ApiError } from '@/lib/api/v2-client';

export function uploadPreviewError(error: unknown) {
  if (error instanceof V2ApiError) {
    if (
      error.code === 'REPORT_TIMEOUT' ||
      error.code === 'REQUEST_TIMEOUT' ||
      error.status === 504
    )
      return '분석 시간이 초과됐어요. 원문을 줄이거나 잠시 후 다시 시도해 주세요.';
    // The edge can replace an upstream 5xx with a non-JSON 403. Do not infer a permission failure.
    if (error.code === 'INVALID_RESPONSE')
      return 'AI 분석 결과를 받지 못했어요. 잠시 후 다시 시도하거나 원문을 저장해 주세요.';
    if (error.code === 'NETWORK_ERROR')
      return 'AI 분석 요청에 실패했어요. 네트워크 연결을 확인하고 다시 시도해 주세요.';
    return error.message;
  }
  return '분석에 실패했어요. 다시 시도하거나 원문을 저장해 주세요.';
}
