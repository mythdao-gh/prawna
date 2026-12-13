import { useDarkMode } from "../../../hooks/useDarkMode.js";
import useChainId from "../../../hooks/useChainId.js";
import useChains from "../../../hooks/useChains.js";
import { useMemo } from "../../../stubs/react.js";
import { WIDGET_PRODUCTION_URL, WIDGET_TESTNET_URL } from "../public/constants.js";
export const useGetStakeWidgetUrl = (asset) => {
	let url = WIDGET_PRODUCTION_URL;
	const isDarkMode = useDarkMode();
	const currentChainId = useChainId();
	const { configs } = useChains();
	const testChains = useMemo(() => configs.filter((chain) => chain.isTestnet), [configs]);
	if (testChains.some((chain) => chain.chainId === currentChainId)) {
		url = WIDGET_TESTNET_URL;
	}
	const params = new URLSearchParams();
	params.append("theme", isDarkMode ? "dark" : "light");
	if (asset) {
		params.append("asset", asset);
	}
	return url + "?" + params.toString();
};
