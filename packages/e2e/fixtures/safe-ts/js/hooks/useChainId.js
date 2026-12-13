import { useMemo } from "../stubs/react.js";
import { useParams } from "../stubs/next.js";
import { parse } from "../stubs/querystring.js";
import { DEFAULT_CHAIN_ID } from "../config/constants.js";
import chains from "../@safe-global/utils/config/chains.js";
import { parsePrefixedAddress } from "../@safe-global/utils/utils/addresses.js";
import { useSafeScope } from "../@safe-global/views/components/tx-flow/safe-scope/context.js";
import useWallet from "./wallets/useWallet.js";
import useChains from "./useChains.js";
// Use the location object directly because Next.js's router.query is available only on mount
const getLocationQuery = () => {
	if (typeof location === "undefined") return {};
	const query = parse(location.search.slice(1));
	return query;
};
export const useUrlChain = () => {
	const queryParams = useParams();
	const { configs } = useChains();
	// Dynamic query params
	const query = queryParams && (queryParams.safe || queryParams.chain) ? queryParams : getLocationQuery();
	const chain = query.chain?.toString() || "";
	const safe = query.safe?.toString() || "";
	const { prefix } = parsePrefixedAddress(safe);
	const shortName = prefix || chain;
	const chainId = shortName ? chains[shortName] || configs.find((item) => item.shortName === shortName)?.chainId : undefined;
	const hasConfigs = configs.length > 0;
	return useMemo(() => {
		if (!shortName) return { status: "absent" };
		if (chainId) return {
			status: "resolved",
			chainId
		};
		// The static EIP-3770 list misses chains only the runtime config knows.
		return hasConfigs ? {
			status: "unknown",
			shortName
		} : {
			status: "pending",
			shortName
		};
	}, [
		shortName,
		chainId,
		hasConfigs
	]);
};
const useWalletChainId = () => {
	const wallet = useWallet();
	const { configs } = useChains();
	const walletChainId = wallet?.chainId && configs.some(({ chainId }) => chainId === wallet.chainId) ? wallet.chainId : undefined;
	return walletChainId;
};
const useChainId = () => {
	const scope = useSafeScope();
	const urlChain = useUrlChain();
	const walletChainId = useWalletChainId();
	if (scope?.chainId) return scope.chainId;
	if (urlChain.status === "resolved") return urlChain.chainId;
	// A default here would query the wrong chain for the Safe in the URL; '' makes consumers skip.
	if (urlChain.status !== "absent") return "";
	return walletChainId || String(DEFAULT_CHAIN_ID);
};
export default useChainId;
