export const verifyStatusToVariant = (verifyContext) => {
	if (!verifyContext) {
		return "unverified";
	}
	if (verifyContext.isScam) {
		return "malicious";
	}
	if (verifyContext.validation === "VALID") {
		return "verified";
	}
	return "unverified";
};
// Ignores `isScam`: a scam-flagged origin is still where the request came from, which attribution needs to record
export const getAttestedOrigin = (verifyContext) => {
	if (verifyContext?.validation !== "VALID") {
		return undefined;
	}
	return verifyContext.origin || undefined;
};
