import ExternalStore from "../../../../../@safe-global/utils/services/ExternalStore.js";
const isOpenStore = new ExternalStore(false);
const open = () => isOpenStore.setStore(true);
const close = () => isOpenStore.setStore(false);
export const useWorkspaceTourOpen = () => ({
	isOpen: isOpenStore.useStore() === true,
	open,
	close
});
