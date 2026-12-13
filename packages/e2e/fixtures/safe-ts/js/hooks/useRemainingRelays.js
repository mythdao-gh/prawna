import { useMemo } from "../stubs/react.js";
import useAsync from "../@safe-global/utils/hooks/useAsync.js";
import useSafeInfo from "./useSafeInfo.js";
import { useCurrentChain } from "./useChains.js";
import { useRelayGetRelaysRemainingV1Query, useLazyRelayGetRelaysRemainingV1Query } from "../@safe-global/store/gateway/AUTO_GENERATED/relay.js";
import { getGasPaymentOptions } from "../@safe-global/utils/utils/gasPaymentOptions.js";
export const MAX_DAY_RELAYS = 5;
export const useRelaysBySafe = () => {
	const chain = useCurrentChain();
	const { safeAddress } = useSafeInfo();
	const { data, error, isLoading } = useRelayGetRelaysRemainingV1Query({
		chainId: chain?.chainId || "",
		safeAddress: safeAddress || ""
	}, { skip: !safeAddress || !chain || !getGasPaymentOptions(chain).includes("FREE_DAILY_LIMIT") });
	const convertedError = useMemo(() => {
		if (!error) return undefined;
		return new Error("message" in error ? String(error.message) : "Failed to fetch relay count");
	}, [error]);
	return [
		data,
		convertedError,
		isLoading
	];
};
export const useLeastRemainingRelays = (ownerAddresses) => {
	const chain = useCurrentChain();
	const { safe } = useSafeInfo();
	const [trigger] = useLazyRelayGetRelaysRemainingV1Query();
	return useAsync(() => {
		if (!chain?.relayer?.safeCreationSponsored) return;
		return Promise.all(ownerAddresses.map((address) => trigger({
			chainId: chain.chainId,
			safeAddress: address
		}).unwrap())).then((result) => {
			const min = Math.min(...result.map((r) => r.remaining));
			return result.find((r) => r.remaining === min);
		}).catch(() => {
			return {
				remaining: 0,
				limit: MAX_DAY_RELAYS
			};
		});
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [
		chain,
		ownerAddresses,
		safe.txHistoryTag,
		trigger
	]);
};
