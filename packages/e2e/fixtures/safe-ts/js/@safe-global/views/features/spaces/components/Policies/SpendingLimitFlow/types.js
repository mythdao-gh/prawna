/** One time is the least permissive period, and the Safe-level flow's default. */
export const DEFAULT_RESET_TIME = "0";
export const createEmptyLimit = () => ({
	tokenAddress: "",
	amount: "",
	resetTime: DEFAULT_RESET_TIME
});
export const createEmptySpender = () => ({
	address: "",
	limits: [createEmptyLimit()]
});
export const createDefaultFormValues = () => ({
	safe: "",
	spenders: [createEmptySpender()]
});
export const spenderAddressPath = (spenderIndex) => `spenders.${spenderIndex}.address`;
export const limitsPath = (spenderIndex) => `spenders.${spenderIndex}.limits`;
export const limitPath = (spenderIndex, limitIndex, field) => `spenders.${spenderIndex}.limits.${limitIndex}.${field}`;
