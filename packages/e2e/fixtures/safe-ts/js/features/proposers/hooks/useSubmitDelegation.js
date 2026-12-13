import { useCallback, useState } from "../../../stubs/react.js";
import { asError } from "../../../@safe-global/utils/services/exceptions/utils.js";
import { encodeEIP1271Signature } from "../public/utils/utils.js";
import { useDelegateMutations } from "../../../@safe-global/utils/hooks/useDelegateMutations.js";
import { isTotpValid } from "../utils/totp.js";
import { PROPOSER_LABEL_PLACEHOLDER } from "../public/constants.js";
import { useCurrentChain } from "../../../hooks/useChains.js";
import useSafeAddress from "../../../hooks/useSafeAddress.js";
/**
* Submits a confirmed delegation (threshold met) to the delegate API.
* Wraps the preparedSignature in EIP-1271 format and calls the appropriate endpoint.
*/
export const useSubmitDelegation = () => {
	const chain = useCurrentChain();
	const safeAddress = useSafeAddress();
	const { addDelegate, deleteDelegate } = useDelegateMutations();
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState();
	const submitDelegation = useCallback(async (delegation) => {
		if (!isTotpValid(delegation.totp)) {
			throw new Error("Delegation has expired. Please create a new delegation request.");
		}
		if (!delegation.preparedSignature) {
			throw new Error("Cannot submit delegation: preparedSignature is not available");
		}
		if (!chain) {
			throw new Error("Cannot submit delegation: chain config is not loaded");
		}
		setIsSubmitting(true);
		setSubmitError(undefined);
		try {
			const eip1271Signature = await encodeEIP1271Signature(delegation.parentSafeAddress, delegation.preparedSignature);
			if (delegation.action === "add") {
				await addDelegate({
					chain,
					createDelegateDto: {
						safe: safeAddress,
						delegate: delegation.delegateAddress,
						delegator: delegation.parentSafeAddress,
						signature: eip1271Signature,
						label: PROPOSER_LABEL_PLACEHOLDER
					}
				});
			} else if (delegation.action === "remove") {
				await deleteDelegate({
					chain,
					delegateAddress: delegation.delegateAddress,
					deleteDelegateDto: {
						delegator: delegation.parentSafeAddress,
						safe: safeAddress,
						signature: eip1271Signature
					}
				});
			}
		} catch (error) {
			const err = asError(error);
			setSubmitError(err);
			throw err;
		} finally {
			setIsSubmitting(false);
		}
	}, [
		chain,
		safeAddress,
		addDelegate,
		deleteDelegate
	]);
	return {
		submitDelegation,
		isSubmitting,
		submitError
	};
};
