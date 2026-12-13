export function invariant(condition, error) {
	if (condition) {
		return;
	}
	throw new Error(error);
}
export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
