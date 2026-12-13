function isBigIntSerialized(value) {
	return value?.__type === "bigint";
}
export function replacer(_, value) {
	if (typeof value === "bigint") {
		let hex = value.toString(16);
		if (hex.length % 2 === 0) {
			hex = "0" + hex;
		}
		return {
			__type: "bigint",
			__value: "0x" + hex
		};
	} else {
		return value;
	}
}
export function reviver(_, value) {
	if (isBigIntSerialized(value)) {
		return BigInt(value.__value);
	}
	return value;
}
