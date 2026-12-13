import { useMemo } from "../../../../stubs/react.js";
import { isAddress } from "../../../../stubs/ethers.js";
import isEqual from "../../../../stubs/lodash.js";
import useAsync from "../../../../@safe-global/utils/hooks/useAsync.js";
import useDebounce from "../../../../@safe-global/utils/hooks/useDebounce.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
import { useSafeScope } from "../../../../@safe-global/views/components/tx-flow/safe-scope/context.js";
import { useHasFeature } from "../../../../hooks/useChains.js";
import useSafeInfo from "../../../../hooks/useSafeInfo.js";
import { isPolicyGuardOnChain } from "../../../../features/policy-guard/public/services/policyEngineDeployments.js";
import { useSafeShieldForDraftTx } from "../../../../features/safe-shield/public/hooks/useSafeShield.js";
import { createMultiTokenTransferParams } from "../../../../services/tx/tokenTransferParams.js";
import { createMultiSendCallOnlyTx } from "../../../../services/tx/tx-sender/create.js";
// Each build reads the Safe's nonce, so the draft waits for a pause in typing
const DRAFT_DEBOUNCE_MS = 500;
export const useDraftTransferGuardCheck = (recipients, tokens) => {
	const scope = useSafeScope();
	const { safe } = useSafeInfo();
	const isAllowlistEnabled = useHasFeature(FEATURES.POLICY_RECIPIENT_ALLOWLIST) === true;
	// Only a Safe behind the policy guard needs the draft, for Safe Shield to check it against the guard's rules.
	const isGuardCheckNeeded = isAllowlistEnabled && isPolicyGuardOnChain(safe.chainId, safe.guard?.value);
	const transfers = useMemo(() => isGuardCheckNeeded ? createMultiTokenTransferParams(recipients.filter((recipient) => isAddress(recipient.recipient) && Number(recipient.amount) > 0), tokens) : [], [
		isGuardCheckNeeded,
		recipients,
		tokens
	]);
	const debouncedTransfers = useDebounce(transfers, DRAFT_DEBOUNCE_MS);
	const [draft] = useAsync(() => {
		if (!debouncedTransfers.length || scope && !scope.sdk) return;
		return createMultiSendCallOnlyTx(debouncedTransfers, scope).then((tx) => ({
			transfers: debouncedTransfers,
			tx
		}));
	}, [debouncedTransfers, scope]);
	// A draft of earlier rows must not stand for the rows on screen while the new one waits for the pause
	useSafeShieldForDraftTx(draft && isEqual(draft.transfers, transfers) ? draft.tx : undefined);
};
