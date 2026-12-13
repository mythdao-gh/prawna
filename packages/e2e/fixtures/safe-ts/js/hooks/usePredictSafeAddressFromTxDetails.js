import { predictSafeAddress } from "../features/multichain/public/utils/utils.js";
import useAsync from "../@safe-global/utils/hooks/useAsync.js";
import { useWeb3ReadOnly } from "./wallets/web3ReadOnly.js";
export function _getSetupFromDataDecoded(dataDecoded) {
	if (dataDecoded?.method !== "createProxyWithNonce") {
		return;
	}
	const singleton = dataDecoded?.parameters?.[0]?.value;
	const initializer = dataDecoded?.parameters?.[1]?.value;
	const saltNonce = dataDecoded?.parameters?.[2]?.value;
	if (typeof singleton !== "string" || typeof initializer !== "string" || typeof saltNonce !== "string") {
		return;
	}
	return {
		singleton,
		initializer,
		saltNonce
	};
}
function isCreateProxyWithNonce(dataDecoded) {
	return dataDecoded?.method === "createProxyWithNonce";
}
export function usePredictSafeAddressFromTxDetails(txDetails) {
	const web3 = useWeb3ReadOnly();
	return useAsync(() => {
		const txData = txDetails?.txData;
		if (!web3 || !txData) {
			return;
		}
		const isMultiSend = txData?.dataDecoded?.method === "multiSend";
		// Extract dataDecoded and factoryAddress
		let dataDecoded;
		let factoryAddress;
		if (isMultiSend) {
			const valueDecoded = txData?.dataDecoded?.parameters?.[0]?.valueDecoded;
			if (Array.isArray(valueDecoded)) {
				const createProxyTx = valueDecoded.find((tx) => isCreateProxyWithNonce(tx?.dataDecoded));
				if (createProxyTx) {
					dataDecoded = createProxyTx?.dataDecoded;
					factoryAddress = createProxyTx?.to;
				}
			}
		} else {
			dataDecoded = txData?.dataDecoded ?? undefined;
			factoryAddress = txData?.to?.value;
		}
		if (!dataDecoded || !isCreateProxyWithNonce(dataDecoded) || !factoryAddress) {
			return;
		}
		const setup = _getSetupFromDataDecoded(dataDecoded);
		if (!setup) {
			return;
		}
		return predictSafeAddress(setup, factoryAddress, web3);
	}, [txDetails?.txData, web3]);
}
