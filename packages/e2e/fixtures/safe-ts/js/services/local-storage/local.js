import Storage from "./Storage.js";
const local = new Storage(typeof window !== "undefined" ? window.localStorage : undefined);
export const localItem = (key) => ({
	get: () => local.getItem(key),
	set: (value) => local.setItem(key, value),
	remove: () => local.removeItem(key)
});
export default local;
