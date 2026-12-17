import { z } from 'zod';
import {
  courseReportSentencesSchema,
  type CourseAnalytics,
} from '@papers/schemas';
export function evidenceFor(analytics: CourseAnalytics) {
  const c = analytics.course;
  return [
    {
      id: 'completion',
      text: `신규 수강자 ${c.cohort_learners}명 중 완강 ${c.completed_learners}명. 완강률 ${c.completion_rate === null ? '계산 불가' : c.completion_rate + '%'}.`,
    },
    {
      id: 'quiz',
      text: `기간 내 퀴즈 ${c.quiz_attempts}회 응시. 평균 ${c.average_quiz_score === null ? '점수 없음' : c.average_quiz_score + '점'}. 재응시를 포함합니다.`,
    },
    {
      id: 'reviews',
      text: `기간 내 작성 후기 ${c.reviews}건. 최신 사본 별점 평균 ${c.average_rating === null ? '없음' : c.average_rating + '점'}.`,
    },
    {
      id: 'coverage',
      text: `상세 기대 ${analytics.coverage.detail_expected}건 중 누락 ${analytics.coverage.missing_details}건, 부적합 ${analytics.coverage.invalid_details}건.`,
    },
  ];
}
export class CourseSentenceGenerator {
  async generate(evidence: ReturnType<typeof evidenceFor>) {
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
    if (!endpoint || !token) return fallback;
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
      const response = await fetch(url, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(30000),
        headers: {
          authorization: 'Bearer ' + token,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: 'papers-report-generator',
          temperature: 0,
          max_tokens: 1500,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                '주어진 근거에만 연결한 한국어 원인 가설과 개선 검토 제안을 JSON으로 작성하세요. 가설은 확정 사실이 아닙니다. 새 숫자나 통계를 만들지 말고 숫자를 문장에 반복하지 마세요. 형태: {"insights":[{"evidence_id":"근거 ID","hypothesis":"가설","suggestion":"제안"}]}. 근거마다 최대 한 개, HTML/URL 없이 작성하세요.',
            },
            { role: 'user', content: JSON.stringify(evidence) },
          ],
        }),
      });
      if (
        !response.ok ||
        Number(response.headers.get('content-length') ?? 0) > 65536
      ) {
        await response.body?.cancel();
        return fallback;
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
      const value = courseReportSentencesSchema.parse(
        JSON.parse(envelope.choices[0].message.content),
      );
      if (
        !value.insights.length ||
        new Set(value.insights.map((i) => i.evidence_id)).size !==
          value.insights.length ||
        value.insights.some(
          (i) =>
            !evidence.some((e) => e.id === i.evidence_id) ||
            /[\d<>]|https?:/i.test(i.hypothesis + i.suggestion),
        )
      )
        return fallback;
      return {
        source: 'model' as const,
        model: 'papers-report-generator',
        insights: value.insights,
      };
    } catch {
      return fallback;
    }
  }
}
