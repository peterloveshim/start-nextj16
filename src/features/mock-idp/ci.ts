import { createHash } from "node:crypto";

// 가상 연계정보 생성기(본인확인기관 흉내). 실제 CI 는 주민번호+국가 연계키의
// 단방향 해시지만, 학습용 mock 은 이름+휴대폰+국가키로 결정적 해시한다.
// 동일인(같은 입력) → 동일 CI. 단방향이라 역산 불가(해시).
export function generateCi(
  identity: { name: string; phone: string },
  nationalKey: string,
): string {
  const digest = createHash("sha256")
    .update(`${identity.name}|${identity.phone}|${nationalKey}`)
    .digest("base64url");
  return `CI-${digest.slice(0, 40)}`;
}

// DI 는 CI 를 서비스코드로 한 번 더 해시한다. 같은 사람이라도 서비스마다
// DI 가 달라 서비스 간 사용자 상호 추적을 막는다(서비스 내 중복가입만 확인).
export function generateDi(ci: string, serviceCode: string): string {
  const digest = createHash("sha256")
    .update(`${ci}|${serviceCode}`)
    .digest("base64url");
  return `DI-${digest.slice(0, 40)}`;
}
