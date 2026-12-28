import type { VerificationStatus } from "./types";

/** Days before a schedule is due for another check. Null means it is not on a review cycle. */
export const REVIEW_DAYS: Record<VerificationStatus, number | null> = {
  operator_verified: 30,
  physically_verified: 30,
  independently_corroborated: 14,
  unverified: 7,
  conflicting: null,
  discontinued: null,
};
