import { useCallback } from "../../../../../stubs/react.js";
import { backOff } from "../../../../../stubs/exponential-backoff.js";
import { useSafeScope } from "../../../../../@safe-global/views/components/tx-flow/safe-scope/context.js";
import { SAVE_CONFIGURATION_ERROR } from "../../../../../@safe-global/views/features/spaces/components/Policies/RecipientAllowlistFlow/constants.js";
import { getHttpStatusFromError } from "../../../../../@safe-global/utils/services/exceptions/utils.js";
import { useCurrentSpaceId } from "../../../public/hooks/useCurrentSpaceId.js";
import { Errors, logError } from "../../../../../services/exceptions/index.js";
import { useAppDispatch } from "../../../../../store/index.js";
import { usePoliciesCreateConfigurationRequestV1Mutation } from "../../../../../store/api/gateway/spacePolicies.js";
import { showNotification } from "../../../../../store/notificationsSlice.js";
export const SAVE_ATTEMPTS = 8;
export const SAVE_RETRY_DELAY_MS = 2e3;
export const SAVE_MAX_RETRY_DELAY_MS = 15e3;
/** CGW rejects a request it cannot verify yet, until the indexers see the proposed or executed transaction. */
const INDEXER_LAG_CODES = ["TRANSACTION_UNKNOWN", "ROOT_NOT_PENDING"];
const isRetryable = (error) => {
	const status = getHttpStatusFromError(error);
	if (status === undefined || status >= 500 || status === 429) return true;
	if (status !== 422) return false;
	const code = error.data?.code;
	return typeof code === "string" && INDEXER_LAG_CODES.includes(code);
};
/** Saves the configurations of a signed request in CGW, which needs them stored before it can activate the policy later. */
export const useSaveAllowlistConfiguration = () => {
	const dispatch = useAppDispatch();
	const spaceId = useCurrentSpaceId();
	const scope = useSafeScope();
	const [createRequest] = usePoliciesCreateConfigurationRequestV1Mutation();
	const chainId = scope?.chainId;
	const safeAddress = scope?.safeAddress;
	const fail = useCallback((error) => {
		logError(Errors._655, error);
		dispatch(showNotification({
			variant: "error",
			message: SAVE_CONFIGURATION_ERROR,
			groupKey: "allowlist-save"
		}));
	}, [dispatch]);
	const save = useCallback(async (configurations, safeTxHash) => {
		try {
			if (!spaceId || !chainId || !safeAddress) throw new Error("Missing save context");
			await backOff(() => createRequest({
				spaceId,
				chainId,
				safeAddress,
				createPolicyConfigurationRequestDto: {
					configurations,
					safeTxHash
				}
			}).unwrap(), {
				numOfAttempts: SAVE_ATTEMPTS,
				startingDelay: SAVE_RETRY_DELAY_MS,
				maxDelay: SAVE_MAX_RETRY_DELAY_MS,
				retry: isRetryable
			});
			return true;
		} catch (e) {
			fail(e);
			return false;
		}
	}, [
		spaceId,
		chainId,
		safeAddress,
		createRequest,
		fail
	]);
	return {
		save,
		fail
	};
};
