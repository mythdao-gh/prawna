/**
* Check if the given origin is a SafePass app (community.safe.global)
*/
export const isSafePassApp = (origin) => {
	return origin.includes("community.safe.global");
};
