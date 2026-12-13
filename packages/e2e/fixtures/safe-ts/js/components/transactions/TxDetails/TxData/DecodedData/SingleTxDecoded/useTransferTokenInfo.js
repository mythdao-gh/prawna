import { useNativeTokenInfo } from "../../../../../../hooks/useNativeTokenInfo.js";
import { useTxTokenInfo } from "../../../../../../@safe-global/utils/hooks/useTxTokenInfo.js";
export const useTransferTokenInfo = (data, value, to, tokenInfoIndex) => {
	const nativeTokenInfo = useNativeTokenInfo();
	return useTxTokenInfo(data, value, to, nativeTokenInfo, tokenInfoIndex);
};
