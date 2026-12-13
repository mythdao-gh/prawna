export const calculatePositionsFiatTotal = (protocols) => {
	if (!protocols || protocols.length === 0) {
		return 0;
	}
	return protocols.reduce((acc, protocol) => acc + Number(protocol.fiatTotal), 0);
};
