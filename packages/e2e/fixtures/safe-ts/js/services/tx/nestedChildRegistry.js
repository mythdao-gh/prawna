/** Hands a value from a child Safe's tx flow to the nested Safe wallet that sends for that child */
export const createNestedChildRegistry = () => {
	const byChildHash = new Map();
	// Exposes `value` under the child's safeTxHash for the duration of `send`
	const withChild = async (childSafeTxHash, value, send) => {
		if (!value) {
			return send();
		}
		const key = childSafeTxHash.toLowerCase();
		byChildHash.set(key, value);
		try {
			return await send();
		} finally {
			// An overlapping call for the same hash may have replaced the entry
			if (byChildHash.get(key) === value) {
				byChildHash.delete(key);
			}
		}
	};
	const get = (childSafeTxHash) => byChildHash.get(childSafeTxHash.toLowerCase());
	return {
		withChild,
		get
	};
};
