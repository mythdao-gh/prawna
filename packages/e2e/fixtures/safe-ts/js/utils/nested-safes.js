export function isNestedSafeCreation(txData) {
	try {
		_getFactoryAddressAndSetupData(txData);
		return true;
	} catch {
		return false;
	}
}
export function _getFactoryAddressAndSetupData(txData) {
	let factoryAddress;
	let dataDecoded;
	if (isCreateProxyWithNonce(txData)) {
		factoryAddress = txData.to.value;
		dataDecoded = txData.dataDecoded;
	} else if (isMultiSend(txData)) {
		const valueDecoded = txData.dataDecoded?.parameters?.find((parameter) => parameter?.name === "transactions")?.valueDecoded;
		const batchTxData = Array.isArray(valueDecoded) ? valueDecoded?.find(isCreateProxyWithNonce) : undefined;
		factoryAddress = batchTxData?.to;
		dataDecoded = batchTxData?.dataDecoded;
	} else {
		throw new Error("Invalid method");
	}
	if (!factoryAddress) {
		throw new Error("Missing factory address");
	}
	if (!Array.isArray(dataDecoded?.parameters)) {
		throw new Error("Invalid parameters");
	}
	const [singleton, initializer, saltNonce] = dataDecoded.parameters;
	if (typeof singleton.value !== "string" || typeof initializer.value !== "string" || typeof saltNonce.value !== "string") {
		throw new Error("Invalid parameter values");
	}
	return {
		factoryAddress,
		singleton: singleton.value,
		initializer: initializer.value,
		saltNonce: saltNonce.value
	};
}
function isCreateProxyWithNonce(txData) {
	return txData.dataDecoded?.method === "createProxyWithNonce";
}
function isMultiSend(txData) {
	return txData.dataDecoded?.method === "multiSend";
}
