import { useCallback, useEffect } from "../../stubs/react.js";
import ExternalStore from "../../@safe-global/utils/services/ExternalStore.js";
import session from "./session.js";
import local from "./local.js";
// External stores for each localStorage key which act as a shared cache for LS
const externalStores = {};
const useStorage = (key, storage) => {
	if (!externalStores[key]) {
		externalStores[key] = new ExternalStore();
	}
	const { getStore, setStore, useStore } = externalStores[key];
	// This is the setter that will be returned
	// It will update the local storage and cache
	const setNewValue = useCallback((value) => {
		setStore((oldValue) => {
			const newValue = value instanceof Function ? value(oldValue) : value;
			if (newValue !== oldValue) {
				storage.setItem(key, newValue);
			}
			return newValue;
		});
	}, [
		key,
		setStore,
		storage
	]);
	// Set the initial value from LS on mount
	useEffect(() => {
		if (getStore() === undefined) {
			const lsValue = storage.getItem(key);
			if (lsValue !== null) {
				setStore(lsValue);
			}
		}
	}, [
		key,
		getStore,
		setStore,
		storage
	]);
	// Subscribe to changes in local storage and update the cache
	// This will work across tabs
	useEffect(() => {
		const onStorageEvent = (event) => {
			if (event.key === storage.getPrefixedKey(key)) {
				const lsValue = storage.getItem(key);
				if (lsValue !== null && lsValue !== getStore()) {
					setStore(lsValue);
				}
			}
		};
		window.addEventListener("storage", onStorageEvent);
		return () => {
			window.removeEventListener("storage", onStorageEvent);
		};
	}, [
		key,
		getStore,
		setStore,
		storage
	]);
	return [useStore(), setNewValue];
};
const useLocalStorage = (key) => {
	const localStorage = useStorage(key, local);
	return localStorage;
};
export const useSessionStorage = (key) => {
	const localStorage = useStorage(key, session);
	return localStorage;
};
export default useLocalStorage;
