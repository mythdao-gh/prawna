import { formatTokenAmount, getResetPeriodLabel } from "../utils/policyLabel.js";
import { formatVisualAmount } from "../../../../../../utils/utils/formatters.js";
import { formatUtcDateTime, formatUtcDayTime } from "../../../../../../utils/utils/date.js";
const SECONDS_PER_MINUTE = 60;
/** Takes unix MINUTES, as CGW returns. */
export const formatResetUtc = (resetsAtMinute) => formatUtcDayTime(resetsAtMinute * SECONDS_PER_MINUTE);
/** `Jun 24, 2026 · 03:35 UTC`, from the latest allowance (re-)set. `updatedAt` is skipped: spending bumps it too. */
export const formatLastUpdated = (spenders) => {
	const createdAts = spenders.flatMap(({ allowances }) => allowances.flatMap(({ createdAt }) => createdAt != null && createdAt > 0 ? [createdAt] : []));
	if (createdAts.length === 0) return undefined;
	return formatUtcDateTime(Math.max(...createdAts));
};
const PERCENT_SCALE = 10000n;
/** The bar fills with what is left to spend, so a full bar reads as untouched headroom. */
export const remainingPercent = (allowance) => {
	const amount = BigInt(allowance.amount);
	if (amount === 0n) return 0;
	const scaled = Number(BigInt(allowance.remaining) * PERCENT_SCALE / amount) / 100;
	return Math.min(100, Math.max(0, scaled));
};
/** `1,500/month`. The symbol lives in the icon column, so it is not repeated here. */
export const formatAllowanceAmount = (allowance) => {
	const amount = formatVisualAmount(allowance.amount, allowance.token.decimals);
	return allowance.resetPeriodMinutes === 0 ? `${amount} one time` : `${amount}/${getResetPeriodLabel(allowance.resetPeriodMinutes)}`;
};
export const formatRemaining = (allowance) => `${formatTokenAmount(allowance.remaining, allowance.token)} remaining`;
export const formatSignedCount = (signed, required) => `${signed} of ${required} signatures`;
export const formatAwaitingSignatures = (missing) => `Waiting for ${missing} more signature${missing === 1 ? "" : "s"}`;
