function isVolumeFee(fee) {
	return typeof fee.volumeBps === "number";
}
function isSurplusFee(fee) {
	return typeof fee.surplusBps === "number";
}
function isPriceImprovementFee(fee) {
	return typeof fee.priceImprovementBps === "number";
}
/**
* Right now it doesn't look like we need the surplus and price improvement fees.
* and that's why we don't use this function yet.
*/
function _resolveNewPartnerFeeBps(fee) {
	if (isVolumeFee(fee)) {
		return fee.volumeBps;
	}
	if (isSurplusFee(fee)) {
		return fee.surplusBps;
	}
	if (isPriceImprovementFee(fee)) {
		return fee.priceImprovementBps;
	}
	return null;
}
export const getOrderFeeBps = (order) => {
	const fullAppData = order.fullAppData;
	if (!fullAppData?.metadata) {
		return 0;
	}
	// Handle legacy partner fee format (v1.3.0) with proper null checks
	const oldPartnerFee = fullAppData.metadata.partnerFee;
	// Check if it's the legacy format and has bps property
	if (oldPartnerFee && typeof oldPartnerFee === "object" && "bps" in oldPartnerFee && typeof oldPartnerFee.bps === "number") {
		return Number(oldPartnerFee.bps);
	}
	// Handle modern partner fee format (v1.4.0) with proper null checks
	const newPartnerFee = fullAppData.metadata.partnerFee;
	if (!newPartnerFee) {
		return 0;
	}
	if (Array.isArray(newPartnerFee)) {
		return newPartnerFee.reduce((acc, fee) => {
			if (isVolumeFee(fee)) {
				return acc + Number(fee.volumeBps);
			}
			return acc;
		}, 0);
	}
	return isVolumeFee(newPartnerFee) ? Number(newPartnerFee.volumeBps) : 0;
};
