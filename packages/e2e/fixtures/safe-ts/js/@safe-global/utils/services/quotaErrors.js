export const QUOTA_EXCEEDED_CODE = "QUOTA_EXCEEDED";
/** The CGW's HTTP 402 body; `resetsAt` is null for a feature whose count never restarts (seats). */
export class QuotaExceededError extends Error {
	feature;
	quota;
	used;
	resetsAt;
	constructor(feature, quota, used, resetsAt, message) {
		super(message);
		this.feature = feature;
		this.quota = quota;
		this.used = used;
		this.resetsAt = resetsAt;
		this.name = "QuotaExceededError";
	}
}
export const getQuotaExceededError = (thrown) => {
	if (typeof thrown !== "object" || thrown === null || !("data" in thrown)) return undefined;
	const data = thrown.data;
	if (typeof data !== "object" || data === null) return undefined;
	const { code, feature, quota, used, resetsAt, message } = data;
	if (code !== QUOTA_EXCEEDED_CODE) return undefined;
	return new QuotaExceededError(typeof feature === "string" ? feature : "unknown", Number(quota) || 0, Number(used) || 0, typeof resetsAt === "string" ? resetsAt : null, typeof message === "string" ? message : "Quota exceeded");
};
