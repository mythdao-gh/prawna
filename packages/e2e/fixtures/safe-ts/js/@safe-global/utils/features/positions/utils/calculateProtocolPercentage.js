export const calculateProtocolPercentage = (protocolFiatTotal, totalFiatValue) => {
	if (totalFiatValue === 0) {
		return 0;
	}
	return Number(protocolFiatTotal) / totalFiatValue;
};
