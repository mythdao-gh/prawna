/**
* Shown for `internal` codes and for any code whose specific cause we cannot
* determine at the point of failure (e.g. a reactive GS026 post-broadcast).
*/
export const CONTRACT_ERROR_FALLBACK = "Something went wrong. Try again, or contact support with the reference below.";
export const GS026_MESSAGES = {
	NOT_SIGNER: "This wallet is not a signer of this Safe Account. Connect a signer wallet.",
	STALE_NONCE: "Another transaction used this nonce. Refresh to get the current one.",
	BAD_SIGNATURE: "Could not verify your signature. Sign the transaction again."
};
const CONTRACT_ERRORS = {
	// --- Bucket A: inline field validation, never an error state ---
	GS001: {
		message: "Set a threshold before you continue",
		handling: "inline-validation"
	},
	GS002: {
		message: "Modules can only be enabled on a contract address",
		handling: "inline-validation"
	},
	GS101: {
		message: "This module address is not valid",
		handling: "inline-validation"
	},
	GS201: {
		message: "Threshold cannot be higher than the number of signers",
		handling: "inline-validation"
	},
	GS202: {
		message: "Threshold must be at least 1 signer",
		handling: "inline-validation"
	},
	GS203: {
		message: "This signer address is not valid",
		handling: "inline-validation"
	},
	GS204: {
		message: "This address is already a signer of this Safe Account",
		handling: "inline-validation"
	},
	GS400: {
		message: "The fallback handler cannot be this Safe Account. Use another address",
		handling: "inline-validation"
	},
	// --- Bucket B: actionable runtime errors ---
	GS000: {
		message: "Could not set up your Safe Account. Refresh and try again.",
		handling: "runtime"
	},
	GS010: {
		message: "Not enough gas to execute this transaction. Increase the gas limit and try again.",
		handling: "runtime"
	},
	GS011: {
		message: "Not enough {nativeAsset} in this Safe Account to cover the network fee.",
		handling: "runtime"
	},
	GS012: {
		message: "Not enough {token} to cover the network fee. Pay with {nativeAsset} instead.",
		handling: "runtime"
	},
	GS020: {
		message: "Could not verify your signature. Sign the transaction again.",
		handling: "runtime"
	},
	GS023: {
		message: "Could not verify your signature. Sign the transaction again.",
		handling: "runtime"
	},
	GS024: {
		message: "Could not verify the signature from your wallet. Reconnect and sign again.",
		handling: "runtime"
	},
	GS025: {
		message: "This transaction needs more confirmations before it can be executed.",
		handling: "runtime"
	},
	GS030: {
		message: "Only signers can confirm this transaction. Connect a signer wallet.",
		handling: "runtime"
	},
	GS102: {
		message: "This module is already enabled on your Safe Account.",
		handling: "runtime"
	},
	GS103: {
		message: "Modules changed since you opened this page. Refresh and try again.",
		handling: "runtime"
	},
	GS205: {
		message: "Signers changed since you opened this page. Refresh and try again.",
		handling: "runtime"
	},
	GS300: {
		message: "This guard is not compatible with your Safe Account.",
		handling: "runtime"
	},
	GS301: {
		message: "This module guard is not compatible with your Safe Account.",
		handling: "runtime"
	},
	// --- Special codes (see Topics 4 & 6) ---
	// GS026: cause-dependent (see GS026_MESSAGES); reactive/unknown cause -> fallback.
	GS026: {
		message: CONTRACT_ERROR_FALLBACK,
		handling: "runtime"
	},
	// GS013: undecodable custom errors; falls back until selector decoding lands.
	GS013: {
		message: CONTRACT_ERROR_FALLBACK,
		handling: "runtime"
	},
	// --- Bucket C: should never reach a user; shared fallback ---
	GS021: {
		message: CONTRACT_ERROR_FALLBACK,
		handling: "internal"
	},
	GS022: {
		message: CONTRACT_ERROR_FALLBACK,
		handling: "internal"
	},
	GS031: {
		message: CONTRACT_ERROR_FALLBACK,
		handling: "internal"
	},
	GS100: {
		message: CONTRACT_ERROR_FALLBACK,
		handling: "internal"
	},
	GS104: {
		message: CONTRACT_ERROR_FALLBACK,
		handling: "internal"
	},
	GS105: {
		message: CONTRACT_ERROR_FALLBACK,
		handling: "internal"
	},
	GS106: {
		message: CONTRACT_ERROR_FALLBACK,
		handling: "internal"
	},
	GS200: {
		message: CONTRACT_ERROR_FALLBACK,
		handling: "internal"
	}
};
const interpolate = (template, params = {}) => template.replace(/\{(\w+)\}/g, (match, key) => {
	const value = params[key];
	return value ?? match;
});
/** Type guard: is `code` a known GS code? */
export const isGsCode = (code) => typeof code === "string" && Object.prototype.hasOwnProperty.call(CONTRACT_ERRORS, code);
const GS_CODE_RE = /\bGS\d{3}\b/;
/**
* Extract a known GS code from an error, if present: an explicit `code`
* property (e.g. a pre-check error that identifies its GS code directly), or a
* code embedded in `reason`/`message`. Lets the UI tell an on-chain (GS) error
* apart from any other error so the code-only support reference is shown for
* GS errors only.
*/
export const getGsCodeFromError = (error) => {
	if (!error) return undefined;
	if (isGsCode(error.code)) return error.code;
	const reason = typeof error.reason === "string" ? error.reason : "";
	const message = typeof error.message === "string" ? error.message : "";
	const match = `${reason} ${message}`.match(GS_CODE_RE);
	return match && isGsCode(match[0]) ? match[0] : undefined;
};
/** Resolve a GS code to its user-facing message, interpolating any placeholders. */
export const getContractErrorMessage = (code, params) => interpolate(CONTRACT_ERRORS[code].message, params);
/** How the given code should be handled in the product. */
export const getContractErrorHandling = (code) => CONTRACT_ERRORS[code].handling;
const PLACEHOLDER_RE = /\{\w+\}/;
/**
* The message for an error's GS code when we have copy specific to that code, so a caller
* showing its own generic wording can replace it with the real cause.
*
* `undefined` means keep your own wording: either the code shares
* `CONTRACT_ERROR_FALLBACK` (nothing specific to say) or a placeholder could not be filled
* from `params` — a raw `{token}` must never reach the user.
*/
export const getSpecificContractErrorMessage = (error, params) => {
	const code = getGsCodeFromError(error);
	if (!code) return undefined;
	const message = getContractErrorMessage(code, params);
	return message === CONTRACT_ERROR_FALLBACK || PLACEHOLDER_RE.test(message) ? undefined : message;
};
/** Resolve a specific GS026 cause to its message. */
export const getGs026Message = (reason) => GS026_MESSAGES[reason];
const REVERT_MESSAGE = /execution reverted|reverted with the following/i;
/**
* Whether a failure is the chain saying the call reverts, as opposed to the node
* being unreachable.
*
* Lives here rather than next to the web transaction-error helpers so that the
* analytics layer can reuse it: those helpers pull a custom-error ABI registry
* that builds several `ethers.Interface` instances at module scope, and the
* analytics provider is imported during app bootstrap.
*/
export const isRevertError = (error) => {
	if (!error) return false;
	const err = error;
	// A known GS revert reason is definitive.
	if (getGsCodeFromError(err)) return true;
	// ethers marks a reverted eth_call/estimateGas as CALL_EXCEPTION.
	if (err.code === "CALL_EXCEPTION") return true;
	// viem/ethers revert text. "reverted with" is anchored to the phrasings those
	// clients actually emit, so an infra failure worded "… reverted with a
	// connection timeout" is not read as a revert.
	if (typeof err.message === "string" && REVERT_MESSAGE.test(err.message)) return true;
	return false;
};
export default CONTRACT_ERRORS;
