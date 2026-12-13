import { useMemo } from "../../../stubs/react.js";
import { ERC20__factory } from "../../../stubs/@safe-global__utils__types.js";
import { isEmptyHexData } from "../utils/hex.js";
const ERC20_INTERFACE = ERC20__factory.createInterface();
export const useTxTokenInfo = (data, value, to, nativeTokenInfo, tokenInfoIndex) => {
	const isERC20Transfer = Boolean(data?.startsWith(ERC20_INTERFACE.getFunction("transfer").selector));
	const isNativeTransfer = value !== "0" && (!data || isEmptyHexData(data));
	return useMemo(() => {
		if (!isERC20Transfer && !isNativeTransfer) {
			return;
		}
		try {
			if (isERC20Transfer) {
				if (!data) {
					return;
				}
				const [recipient, transferValue] = ERC20_INTERFACE.decodeFunctionData("transfer", data);
				const tokenInfo = isERC20Transfer ? tokenInfoIndex?.[to] : undefined;
				if (tokenInfo?.type !== "ERC20") {
					return;
				}
				return {
					recipient,
					transferValue,
					tokenInfo
				};
			}
			if (!value || value === "0") {
				return;
			}
			return {
				recipient: to,
				transferValue: value,
				tokenInfo: nativeTokenInfo
			};
		} catch {
			return;
		}
	}, [
		isERC20Transfer,
		isNativeTransfer,
		value,
		nativeTokenInfo,
		to,
		data,
		tokenInfoIndex
	]);
};
