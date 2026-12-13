import { useCallback } from "../../../stubs/react.js";
import useOnboard, { connectWallet } from "../../../hooks/wallets/useOnboard.js";
const useConnectWallet = () => {
	const onboard = useOnboard();
	return useCallback(() => {
		if (!onboard) {
			return Promise.resolve(undefined);
		}
		return connectWallet(onboard);
	}, [onboard]);
};
export default useConnectWallet;
