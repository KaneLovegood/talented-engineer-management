export const KSTN_MOBILE_USER_AGENT_TOKEN = 'KSTNMobile';

export function isCapacitorMobileUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) {
    return false;
  }

  return userAgent.includes(KSTN_MOBILE_USER_AGENT_TOKEN);
}
