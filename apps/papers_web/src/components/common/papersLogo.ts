// 기획서 v7 2장: 로고는 우체국 모자 심볼 + 워드마크 Papers다.
// 심볼 원본은 public/images/papers-logo.png(1536×1024, 여백 포함)이고,
// 화면에는 모자 영역만 잘라 낸 사본을 쓴다. 원본은 수정하지 않는다.
// 최소 높이 24px, 주변 여백은 모자 높이의 25% (기획서 기본값).
export const logoMark = {
  src: '/images/papers-logo-mark.png',
  width: 647,
  height: 400,
} as const;
