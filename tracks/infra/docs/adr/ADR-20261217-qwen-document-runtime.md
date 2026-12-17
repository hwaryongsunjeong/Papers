# Document Qwen 운영 연결

사용자가 #196 머지와 운영 배포·실제 보고서 생성을 승인했다. Document API에 기존 shared Qwen3-14B의 Gateway 별칭 document-report URL과 런타임 자격을 연결한다.

- 기존 Omoki/AI Lab과 동일한 Secrets Manager Gateway 키를 ESO로 전달한다. 현재 Gateway는 공유 master key 방식이며 서비스별 제한 키가 아니다. 새 키를 만들거나 값을 출력하지 않는다. 별도 ExternalSecret으로 Document API에만 주입하며 다른 Document 워커에는 전달하지 않는다. 서비스별 제한 자격은 Gateway 인증 체계의 후속 개선이다.
- PUT 보고서 초안 경로만 ingress backend 40초/request 45초를 허용한다. 모델 30초 제한과 웹 생성 요청 45초를 수용하며 일반 API 경로는 변경하지 않는다.
- GPU/모델 replicas·노드 수·가드레일 라우팅은 유지한다. API의 DB named lock으로 보고서 모델 호출은 한 번에 하나만 실행된다. GPU 우선순위 보장은 아니다.
- 실제 공개 HTTPS에서 로그인한 계정으로 보고서 생성/model 출처/확정·조회까지 검증한다. 검증 문서는 생성 ID로 한정해 정리한다.
