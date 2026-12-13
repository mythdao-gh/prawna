import { isPayFromSafeAvailable } from "../utils/isPayFromSafeAvailable.js";
/** Merges the CGW quote into an unsigned SafeTx; signed payloads keep their fee params. */
export const mergePayFromSafeFeeParams = async ({ safeTx, chain, isPayFromSafe, feeGasToken, chainId, safeAddress, numberSignatures, currency, dispatch, scope }) => {
	const unchanged = {
		safeTx,
		feesMerged: false
	};
	if (safeTx.signatures.size > 0) return unchanged;
	if (!isPayFromSafeAvailable(chain)) return unchanged;
	if (!isPayFromSafe) return unchanged;
	// Signing without the quoted token would make the signer pay while the card says Safe account.
	if (!feeGasToken) {
		throw new Error("The fee quote for paying from the Safe account is not ready. Try again in a moment.");
	}
	const { resolveFeeParams } = await import("../../services/resolveFeeParams");
	const merged = await resolveFeeParams({
		chainId,
		safeAddress,
		safeTx,
		gasToken: feeGasToken,
		numberSignatures,
		currency,
		dispatch,
		scope
	});
	return {
		safeTx: merged,
		feesMerged: true
	};
};
