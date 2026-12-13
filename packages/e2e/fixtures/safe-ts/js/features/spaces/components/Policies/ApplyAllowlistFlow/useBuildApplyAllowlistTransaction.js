import { useContext, useEffect } from "../../../../../stubs/react.js";
import { useSafeScope } from "../../../../../@safe-global/views/components/tx-flow/safe-scope/context.js";
import { SafeTxContext } from "../../../../../@safe-global/views/components/tx-flow/SafeTxContext.js";
import { asError } from "../../../../../@safe-global/utils/services/exceptions/utils.js";
import { FEATURES } from "../../../../../@safe-global/utils/utils/chains.js";
import { GUARD_NOT_SUPPORTED_ERROR } from "../../../../../@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants.js";
import { isPolicyGuardOnChain } from "../../../../policy-guard/public/services/policyEngineDeployments.js";
import { createApplyConfigurationTx } from "../../../../policy-guard/public/services/policyGuardEncoders.js";
import { useHasFeature } from "../../../../../hooks/useChains.js";
import { createTx } from "../../../../../services/tx/tx-sender/create.js";
/** Sets the `applyConfiguration` call that commits a requested root, replaying the configurations CGW stored for it. */
export const useBuildApplyAllowlistTransaction = (guardAddress, configurations) => {
	const { setSafeTx, setSafeTxError } = useContext(SafeTxContext);
	const scope = useSafeScope();
	const isAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true;
	const sdk = scope?.sdk;
	const chainId = scope?.chainId;
	// Keyed by value so an equal but re-created array does not rebuild the transaction.
	const configurationsKey = JSON.stringify(configurations);
	useEffect(() => {
		setSafeTx(undefined);
		setSafeTxError(undefined);
		if (!isAllowlistEnabled || !chainId) return;
		// CGW supplies the guard address, so never ask a signer to call one that isn't ours
		if (!isPolicyGuardOnChain(chainId, guardAddress)) {
			setSafeTxError(new Error(GUARD_NOT_SUPPORTED_ERROR));
			return;
		}
		if (!sdk) return;
		let isStale = false;
		createTx(createApplyConfigurationTx(guardAddress, JSON.parse(configurationsKey)), undefined, scope).then((tx) => {
			if (!isStale) setSafeTx(tx);
		}).catch((e) => {
			if (!isStale) setSafeTxError(asError(e));
		});
		return () => {
			isStale = true;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps -- `scope` is a new object on every Safe poll
	}, [
		chainId,
		guardAddress,
		configurationsKey,
		sdk,
		isAllowlistEnabled,
		setSafeTx,
		setSafeTxError
	]);
};
