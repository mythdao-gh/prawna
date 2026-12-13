import { spendingLimitsApi, toSpendingLimitsArgs, useGetSpendingLimitsQuery } from "../../store/spendingLimitsApi.js";
import { useState } from "../../../../stubs/react.js";
import { skipToken } from "../../../../stubs/@reduxjs__toolkit__query.js";
import { asError } from "../../../../@safe-global/utils/services/exceptions/utils.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
import { useHasFeature } from "../../../../hooks/useChains.js";
import { useAppSelector } from "../../../../store/index.js";
import { selectSafeInfo } from "../../../../store/safeInfoSlice.js";
import { selectRpc } from "../../../../store/settingsSlice.js";

const NO_SPENDING_LIMITS = [];
/** A failed read waits for no transaction: it is read again on this interval until it succeeds. */
export const SPENDING_LIMITS_RETRY_MS = 3e4;
/** The spending limits of the given Safe, read from the chain once and shared by every caller. */
export const useSafeSpendingLimits = (safe, { refetchOnMount = false } = {}) => {
	const isEnabled = useHasFeature(FEATURES.SPENDING_LIMIT) === true;
	const customRpcs = useAppSelector(selectRpc);
	const args = isEnabled && safe ? toSpendingLimitsArgs(safe, customRpcs) : skipToken;

	const [mountedAt] = useState(Date.now);
	const { currentData, isFetching, error, fulfilledTimeStamp } = useGetSpendingLimitsQuery(args, {
		pollingInterval: isError ? SPENDING_LIMITS_RETRY_MS : 0,
		refetchOnMountOrArgChange: refetchOnMount
	});
	const isReadSinceMount = (fulfilledTimeStamp ?? 0) >= mountedAt;
	const spendingLimits = refetchOnMount && !isReadSinceMount ? undefined : currentData;
	return {
		spendingLimits,
		loading: !spendingLimits && isFetching,
		error: !spendingLimits && error ? asError(error) : undefined
	};
};
/** The spending limits of the Safe in the URL, also inside a Space flow: unlike useSafeInfo, it ignores the Safe scope. */
const useSpendingLimits = () => {
	const safe = useAppSelector(selectSafeInfo).data;
	const { spendingLimits, loading } = useSafeSpendingLimits(safe);
	return {
		spendingLimits: spendingLimits ?? NO_SPENDING_LIMITS,
		loading
	};
};
export default useSpendingLimits;
