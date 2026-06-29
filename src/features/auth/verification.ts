// 비대면 실명확인 채널(4종). 최소 2종 충족해야 통과(이른바 '4중 2').
export const VERIFICATION_CHANNELS = [
  "idCard", // 신분증 사본 제출
  "videoCall", // 영상통화 확인
  "microDeposit", // 기존 계좌 1원(소액) 이체 인증
  "accessMedia", // 접근매체(보안카드/OTP) 확인
] as const;

export type VerificationChannel = (typeof VERIFICATION_CHANNELS)[number];

export const REQUIRED_CHANNEL_COUNT = 2;

// 선택 채널 중 유효한 것만 중복 제거하여 센다.
export function countVerifiedChannels(
  selected: VerificationChannel[],
): number {
  const valid = new Set(
    selected.filter((c) => VERIFICATION_CHANNELS.includes(c)),
  );
  return valid.size;
}

// 4중 2 충족 여부.
export function isIdentityVerified(selected: VerificationChannel[]): boolean {
  return countVerifiedChannels(selected) >= REQUIRED_CHANNEL_COUNT;
}
