import ExternalStore from "../../../../@safe-global/utils/services/ExternalStore.js";
// External store for Ledger hash comparison
const ledgerHashStore = new ExternalStore(undefined);
export const showLedgerHashComparison = (hash) => {
	ledgerHashStore.setStore(hash);
};
export const hideLedgerHashComparison = () => {
	ledgerHashStore.setStore(undefined);
};
export default ledgerHashStore;
