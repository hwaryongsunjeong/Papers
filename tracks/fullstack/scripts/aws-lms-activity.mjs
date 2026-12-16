// Requires the temporary AWS-backed LMS API on 127.0.0.1:14030.
// Creates labelled demo activity; does not overwrite any existing review.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const base = "http://127.0.0.1:14030";
const origin = "https://lms.paperbird.cloud";
async function request(path, method = "GET", body, status = 200) {
  const response = await fetch(base + "/v1/" + path, {
    method,
    signal: AbortSignal.timeout(20000),
    headers: {
      Origin: origin,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.equal(response.status, status, `${method} ${path} status`);
  return response.json();
}
async function main() {
  const user = "learner01",
    track = "integer-m1";
  const detail = await request("tracks/" + track);
  const video = detail.sections
    .flatMap((section) => section.contents)
    .find((content) => content.content_type === "video");
  assert.ok(video);
  const event = (content_id, event_name) => ({
    log_id: randomUUID(),
    event_time: new Date().toISOString(),
    user_id: user,
    content_id,
    event_name,
    device_os: "Other",
  });
  const start = event(detail.track_content_id, "course_start");
  const first = await request(`learners/${user}/events`, "POST", start);
  const retry = await request(`learners/${user}/events`, "POST", start);
  assert.deepEqual(first, retry);
  const playback = {
    ...event(video.content_id, "video_start"),
    position_sec: 0,
    watched_sec: 0,
    playback_rate: 1,
  };
  await request(`learners/${user}/events`, "POST", playback);
  const own = await request(`learners/${user}/reviews/${track}`);
  let review = own.review;
  if (!review)
    review = await request(
      `learners/${user}/reviews/${track}`,
      "PUT",
      {
        rating: 5,
        text: "[AWS 연결 검증] 학습·수강평 저장과 Document 전달 확인용 데모 후기입니다.",
        request_id: randomUUID(),
        expected_version: 0,
      },
      201,
    );
  console.log(
    "PASS AWS-backed LMS course_start (same-ID retry), video_start and review:",
    {
      log_ids: [start.log_id, playback.log_id],
      review_id: review.review_id,
    },
  );
}
main().catch((error) => {
  console.error(
    "AWS-backed LMS activity failed:",
    error instanceof assert.AssertionError ? error.message : "request failed",
  );
  process.exitCode = 1;
});
