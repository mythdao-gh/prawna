import { sameAddress } from "../../../../../@safe-global/utils/utils/addresses.js";
export const getSignedProgress = (submitted, required) => `${submitted} of ${required} signed`;
/** "2 more needed", or "2 more from 3 signers" once the unsigned owners are known */
export const getMissingSummary = (missing, unsignedCount) => unsignedCount === undefined ? `${missing} more needed` : `${missing} more from ${unsignedCount} ${unsignedCount === 1 ? "signer" : "signers"}`;
export const getSignersHeader = (submitted, required, unsignedCount) => {
	const progress = getSignedProgress(submitted, required);
	if (submitted >= required) return `${progress} · threshold met`;
	return `${progress} · ${getMissingSummary(required - submitted, unsignedCount)}`;
};
/** The connected wallet first, then the user's other wallets, then the owners who signed, then the rest */
export const sortSigners = (signers, confirmations, isYou = () => false, isConnected = () => false) => {
	const statuses = signers.map((signer) => ({
		...signer,
		signed: confirmations.some(({ signer: { value } }) => sameAddress(value, signer.value))
	}));
	const rank = ({ value, signed }) => isConnected(value) ? -1 : isYou(value) ? 0 : signed ? 1 : 2;
	return [...statuses].sort((a, b) => rank(a) - rank(b));
};
/** Green when the user can act on it now, amber when they must wait on others or on an earlier transaction */
export const getGaugeTone = (status) => status === "sign" || status === "execute" ? "success" : "warning";
export const getStatusTitle = (status, nextNonce) => {
	if (status === "execute") return "Ready to execute";
	if (status === "sign") return "Ready to sign";
	if (status === "waiting") return "Waiting on others";
	return nextNonce === undefined ? "Blocked" : `Blocked by #${nextNonce}`;
};
/** Up to two names, else a count: "Ana", "Ana and Max", "3 signers" */
const people = (names) => names.length > 2 ? `${names.length} signers` : names.join(" and ");
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
const getWaitingHint = (missing, waitingOn) => {
	if (missing <= 0) return "Fully signed.";
	if (!waitingOn?.length) return `Waiting on ${plural(missing, "more signature")}.`;
	const who = missing < waitingOn.length ? `${missing} more from ${people(waitingOn)}` : people(waitingOn);
	return `Waiting on ${who}.`;
};
/** The next step: what the user can do now, or what the transaction waits on */
export const getStatusHint = ({ status, nonce, nextNonce, missing, waitingOn }) => {
	const behind = nonce !== undefined && nextNonce !== undefined && nonce > nextNonce;
	const after = behind ? `Executes after #${nextNonce}. ` : "";
	switch (status) {
		case "execute": return "Fully signed and next in line. Execute it.";
		case "sign":
			if (behind) return `${after}You can sign this now.`;
			return missing === 1 ? "Yours is the last signature needed." : "Needs your signature. Sign it.";
		case "waiting": return `${after}${getWaitingHint(missing, waitingOn)}`;
		case "blocked": return nextNonce === undefined ? "Fully signed. Executes after an earlier transaction." : `Fully signed. Executes after #${nextNonce}.`;
	}
};
/** The gauge's accessible name: the status, then the count */
export const getGaugeLabel = (title, submitted, required) => `${title}. ${submitted} of ${plural(required, "signature")}`;
