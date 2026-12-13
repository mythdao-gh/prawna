import { useSyncExternalStore } from "../../../stubs/react.js";
// Singleton with getter/setter whose hook triggers a re-render
class ExternalStore {
	store;
	listeners = new Set();
	constructor(initialValue) {
		this.store = initialValue;
	}
	getStore = () => {
		return this.store;
	};
	setStore = (value) => {
		if (value !== this.store) {
			this.store = value instanceof Function ? value(this.store) : value;
			this.listeners.forEach((listener) => listener());
		}
	};
	subscribe = (listener) => {
		this.listeners.add(listener);
		return () => {
			this.listeners.delete(listener);
		};
	};
	useStore = () => {
		// eslint-disable-next-line react-hooks/rules-of-hooks
		return useSyncExternalStore(this.subscribe, this.getStore, this.getStore);
	};
}
export default ExternalStore;
