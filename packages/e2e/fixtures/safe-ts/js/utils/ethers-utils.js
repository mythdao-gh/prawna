import { Signature } from "../stubs/ethers.js";
// https://docs.ethers.io/v5/api/providers/types/#providers-TransactionResponse
export let EthersTxReplacedReason = /* @__PURE__ */ function(EthersTxReplacedReason) {
	EthersTxReplacedReason["repriced"] = "repriced";
	EthersTxReplacedReason["cancelled"] = "cancelled";
	EthersTxReplacedReason["replaced"] = "replaced";
	return EthersTxReplacedReason;
}({});
export const didRevert = (receipt) => {
	return receipt?.status === 0;
};
export const didReprice = (error) => {
	return error.reason === EthersTxReplacedReason.repriced;
};
export const isTimeoutError = (value) => {
	return !!value && "reason" in value && value.reason === "timeout" && "code" in value;
};
export const splitSignature = (sigBytes) => {
	return Signature.from(sigBytes);
};
export const joinSignature = (splitSig) => {
	return Signature.from(splitSig).serialized;
};
