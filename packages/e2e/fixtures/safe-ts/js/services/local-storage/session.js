import Storage from "./Storage.js";
const session = new Storage(typeof window !== "undefined" ? window.sessionStorage : undefined);
export const sessionItem = (key) => ({
	get: () => session.getItem(key),
	set: (value) => session.setItem(key, value),
	remove: () => session.removeItem(key)
});
export default session;
