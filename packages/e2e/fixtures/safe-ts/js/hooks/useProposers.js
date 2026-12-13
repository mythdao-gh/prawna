import { useCallback } from "../stubs/react.js";
import useSafeInfo from "./useSafeInfo.js";
import useWallet from "./wallets/useWallet.js";
import { useChain, useHasFeature } from "./useChains.js";
import { FEATURES, hasFeature } from "../@safe-global/utils/utils/chains.js";
import { useDelegatesGetDelegatesV2Query, useDelegatesGetDelegatesV3Query, useLazyDelegatesGetDelegatesV2Query, useLazyDelegatesGetDelegatesV3Query } from "../@safe-global/store/gateway/AUTO_GENERATED/delegates.js";
export const hasDelegate = ({ results }, address) => results.some((proposer) => proposer.delegate === address);
const useProposers = (ofSafe, { skip = false } = {}) => {
	const currentSafe = useSafeInfo();
	const chainId = ofSafe?.chainId ?? currentSafe.safe.chainId;
	const safeAddress = ofSafe?.address ?? currentSafe.safeAddress;
	const isCurrentChainQueueService = useHasFeature(FEATURES.QUEUE_SERVICE);
	const chainOfSafe = useChain(ofSafe?.chainId ?? "");
	const isQueueService = ofSafe ? chainOfSafe && hasFeature(chainOfSafe, FEATURES.QUEUE_SERVICE) : isCurrentChainQueueService;
	const shouldFetch = !skip && Boolean(chainId && safeAddress) && isQueueService !== undefined;
	const queryArg = shouldFetch ? {
		chainId,
		safe: safeAddress
	} : undefined;
	const transactionServiceResult = useDelegatesGetDelegatesV2Query(queryArg, { skip: !shouldFetch || isQueueService });
	const queueServiceResult = useDelegatesGetDelegatesV3Query(queryArg, { skip: !shouldFetch || !isQueueService });
	return isQueueService ? queueServiceResult : transactionServiceResult;
};
// Awaits the delegates query, for callers that must answer once and cannot revise the answer later.
export const useGetIsWalletProposer = () => {
	const wallet = useWallet();
	const { safe: { chainId }, safeAddress } = useSafeInfo();
	const { data } = useProposers();
	const isQueueService = useHasFeature(FEATURES.QUEUE_SERVICE);
	const [fetchTransactionServiceProposers] = useLazyDelegatesGetDelegatesV2Query();
	const [fetchQueueServiceProposers] = useLazyDelegatesGetDelegatesV3Query();
	const fetchProposers = isQueueService ? fetchQueueServiceProposers : fetchTransactionServiceProposers;
	const isProposer = data ? hasDelegate(data, wallet?.address) : undefined;
	const walletAddress = wallet?.address;
	return useCallback(async () => {
		if (isProposer !== undefined) return isProposer;
		if (!walletAddress || !chainId || !safeAddress) return false;
		try {
			return hasDelegate(await fetchProposers({
				chainId,
				safe: safeAddress
			}, true).unwrap(), walletAddress);
		} catch {
			return false;
		}
	}, [
		isProposer,
		walletAddress,
		chainId,
		safeAddress,
		fetchProposers
	]);
};
export const useIsWalletProposer = () => {
	const wallet = useWallet();
	const { data } = useProposers();
	return data ? hasDelegate(data, wallet?.address) : undefined;
};
export default useProposers;
