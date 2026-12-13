import { useCallback } from "../../../stubs/react.js";
import { useWalletConnectSearchParamUri } from "./useWalletConnectSearchParamUri.js";
const useWcUri = () => {
	const [searchParamWcUri, setSearchParamWcUri] = useWalletConnectSearchParamUri();
	const uri = searchParamWcUri || "";
	const clearUri = useCallback(() => {
		setSearchParamWcUri(null);
	}, [setSearchParamWcUri]);
	return [uri, clearUri];
};
export default useWcUri;
