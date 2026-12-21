import { z } from 'zod';
import {
  courseReportSentencesSchema,
  type CourseAnalytics,
} from '@papers/schemas';
// Sample size limits interpretation. It cannot establish a causal probability.
function confidence(n: number) {
  if (!n) return '확신도 판단 불가(자료 없음).';
  if (n < 10) return '확신도 낮음(표본 부족).';
  return '원인에 대한 확신도는 추가 검증이 필요합니다.';
}
export function evidenceFor(analytics: CourseAnalytics) {
  const c = analytics.course;
  return [
    {
      id: 'completion',
      text: `신규 수강자 ${c.cohort_learners}명 중 완강 ${c.completed_learners}명. 완강률 ${c.completion_rate === null ? '계산 불가' : c.completion_rate + '%'}. ${confidence(c.cohort_learners)}`,
    },
    {
      id: 'quiz',
      text: `기간 내 퀴즈 ${c.quiz_attempts}회 응시. 평균 ${c.average_quiz_score === null ? '점수 없음' : c.average_quiz_score + '점'}. 재응시를 포함합니다. ${confidence(c.quiz_attempts)}`,
    },
    {
      id: 'reviews',
      text: `기간 내 작성 후기 ${c.reviews}건. 최신 사본 별점 평균 ${c.average_rating === null ? '없음' : c.average_rating + '점'}. ${confidence(c.reviews)}`,
    },
    {
      id: 'coverage',
      text: `학습 이벤트 상세 수집 기대 ${analytics.coverage.detail_expected}건 중 누락 ${analytics.coverage.missing_details}건, 부적합 ${analytics.coverage.invalid_details}건. ${confidence(analytics.coverage.detail_expected)}`,
    },
  ];
}
export const COURSE_REPORT_PROMPT_VERSION = 'qwen-course-v3';
export const courseReportModel = () =>
  process.env.DOCUMENT_REPORT_GENERATOR_MODEL ?? 'document-report';

export function modelEvidenceIds(a: CourseAnalytics) {
  return [
    ...(a.course.cohort_learners > 0 ? ['completion'] : []),
    ...(a.course.quiz_attempts > 0 ? ['quiz'] : []),
    ...(a.course.reviews > 0 ? ['reviews'] : []),
    ...(a.coverage.detail_expected > 0 ? ['coverage'] : []),
  ];
}

export class CourseSentenceGenerator {
  async generate(
    evidence: ReturnType<typeof evidenceFor>,
    eligibleIds = evidence.map((e) => e.id),
  ) {
    const fallback = {
      source: 'template' as const,
      model: null,
      insights: evidence.map((e) => ({
        evidence_id: e.id,
        hypothesis: '집계 수치만으로 원인을 확정할 수 없습니다.',
        suggestion: '표본과 원본 기록을 확인한 뒤 개선 여부를 검토해 주세요.',
      })),
    };
    const endpoint = process.env.DOCUMENT_REPORT_GENERATOR_URL,
      token = process.env.DOCUMENT_REPORT_GENERATOR_TOKEN;
    const modelEvidence = evidence.filter((e) => eligibleIds.includes(e.id));
    if (!endpoint || !token || !modelEvidence.length) return fallback;
    try {
      const url = new URL(endpoint);
      if (
        !['http:', 'https:'].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.hash ||
        url.search
      )
        return fallback;
      const sentence = z
        .string()
        .min(1)
        .max(220)
        .regex(/^[^\d<>]*$/);
      const output = courseReportSentencesSchema.extend({
        insights: z
          .array(
            z.strictObject({
              evidence_id: z.enum(
                modelEvidence.map((e) => e.id) as [string, ...string[]],
              ),
              hypothesis: sentence,
              suggestion: sentence,
            }),
          )
          .length(modelEvidence.length),
      });
      const response = await fetch(url, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(30000),
        headers: {
          authorization: 'Bearer ' + token,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: courseReportModel(),
          temperature: 0,
          max_tokens: 1500,
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: 'course_report',
              strict: true,
              schema: z.toJSONSchema(output),
            },
          },
          chat_template_kwargs: { enable_thinking: false },
          messages: [
            {
              role: 'system',
              content:
                '주어진 근거에만 연결한 한국어 원인 가설과 개선 검토 제안을 JSON으로 작성하세요. 가설은 확정 사실이 아닙니다. 새 숫자나 통계를 만들지 말고 숫자를 문장에 반복하지 마세요. 형태: {"insights":[{"evidence_id":"근거 ID","hypothesis":"가설","suggestion":"제안"}]}. 각 가설과 제안은 짧은 한 문장으로 작성하세요. 숫자/HTML/URL을 포함하지 마세요. completion은 신규 수강자 집단의 완강 현황이며 수강자가 존재하면 유입이 없다고 쓰지 마세요. reviews는 후기 수와 평점일 뿐 만족도 원인이나 후기 작성 비율을 알 수 없습니다. coverage는 이벤트 수집 파이프라인 누락이며 교육 콘텐츠 품질과 관계없습니다. 적은 표본으로 원인이나 품질을 단정하지 말고 추가 관찰을 제안하세요. 전달한 근거마다 정확히 하나씩 작성하세요. 데이터가 없거나 부족하면 원인을 추측하지 말고 근거 부족을 설명하세요.',
            },
            { role: 'user', content: JSON.stringify(modelEvidence) },
          ],
        }),
      });
      if (
        !response.ok ||
        Number(response.headers.get('content-length') ?? 0) > 65536
      ) {
        await response.body?.cancel();
        return response.status === 429 || response.status >= 500
          ? { ...fallback, retryable: true }
          : fallback;
      }
      // Bound streamed data as well as headers, using the same request deadline.
      const reader = response.body?.getReader();
      if (!reader) return fallback;
      let length = 0;
      const chunks: Uint8Array[] = [];
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          length += value.length;
          if (length > 65536) {
            await reader.cancel();
            return fallback;
          }
          chunks.push(value);
        }
      } finally {
        reader.releaseLock();
      }
      const envelope = z
        .object({
          choices: z
            .array(z.object({ message: z.object({ content: z.string() }) }))
            .min(1),
        })
        .parse(JSON.parse(Buffer.concat(chunks).toString()));
      const value = output.parse(
        JSON.parse(envelope.choices[0].message.content),
      );
      if (
        new Set(value.insights.map((i) => i.evidence_id)).size !==
          modelEvidence.length ||
        value.insights.some((i) =>
          [i.hypothesis, i.suggestion].some((line) => {
            const normalized = line.normalize('NFKC').replace(/\p{Cf}/gu, '');
            return (
              !normalized.trim() ||
              /[\p{N}<>]|(?:https?|ftp|mailto|javascript|data):|www\.|[a-z]+\.[a-z]{2,}\b/iu.test(
                normalized,
              )
            );
          }),
        )
      )
        return fallback;
      return {
        source: 'model' as const,
        model: courseReportModel(),
        insights: evidence.map(
          (e) =>
            value.insights.find((i) => i.evidence_id === e.id) ??
            fallback.insights.find((i) => i.evidence_id === e.id)!,
        ),
      };
    } catch (error) {
      return error instanceof TypeError ||
        (error instanceof Error && error.name === 'TimeoutError')
        ? { ...fallback, retryable: true }
        : fallback;
    }
  }
}
