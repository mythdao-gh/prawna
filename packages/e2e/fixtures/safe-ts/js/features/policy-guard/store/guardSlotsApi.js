import ErrorCodes from "../../../@safe-global/utils/services/exceptions/ErrorCodes.js";
import { logError } from "../../../services/exceptions/index.js";
import { gatewayApi } from "../../../store/api/gateway/index.js";
import { readWithChainProvider } from "./readWithChainProvider.js";
// Loaded on first read: its RPC error helpers pull contract ABIs that the always-loaded hook must not
const loadReadGuardSlots = () => import("../services/readGuardSlots").then(({ readGuardSlots }) => readGuardSlots, (error) => {
	logError(ErrorCodes._654, error);
	throw error;
});
export const guardSlotsApi = gatewayApi.injectEndpoints({ endpoints: (builder) => ({ getGuardSlots: builder.query({ queryFn: ({ chainId, safeAddress, customRpc }, { getState }) => readWithChainProvider(getState(), chainId, customRpc, async (provider) => {
	const readGuardSlots = await loadReadGuardSlots();
	return readGuardSlots(provider, safeAddress);
}) }) }) });
export const { useGetGuardSlotsQuery } = guardSlotsApi;
