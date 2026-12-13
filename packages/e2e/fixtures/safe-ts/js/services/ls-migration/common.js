export const parseLsValue = (value) => {
	if (typeof value === "string" && value.length > 0) {
		try {
			return JSON.parse(value);
		} catch (e) {
			console.error("Failed to parse stored value", value);
			return;
		}
	}
};
