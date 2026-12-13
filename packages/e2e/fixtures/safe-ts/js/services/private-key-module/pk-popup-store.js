import ExternalStore from "../../@safe-global/utils/services/ExternalStore.js";
import { sessionItem } from "../local-storage/session.js";
const defaultValue = {
	isOpen: false,
	privateKey: ""
};
const STORAGE_KEY = "privateKeyModulePK";
const pkStorage = sessionItem(STORAGE_KEY);
const popupStore = new ExternalStore(pkStorage.get() || defaultValue);
popupStore.subscribe(() => {
	pkStorage.set(popupStore.getStore() || defaultValue);
});
export default popupStore;
