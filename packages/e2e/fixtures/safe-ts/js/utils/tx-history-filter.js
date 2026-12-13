import { useMemo } from "../stubs/react.js";
import { useRouter } from "../stubs/next.js";
import { startOfDay, endOfDay, isValid } from "../stubs/date-fns.js";
import { getModuleTransactions, getIncomingTransfers, getMultisigTransactions, getOutgoingTransfers } from "./transactions.js";
import { parsePrefixedAddress } from "../@safe-global/utils/utils/addresses.js";
import { useSafeLinkQuery } from "../hooks/useSafeLinkQuery.js";
import { useHasFeature } from "../hooks/useChains.js";
import { FEATURES } from "../@safe-global/utils/utils/chains.js";
export let TxFilterType = /* @__PURE__ */ function(TxFilterType) {
	TxFilterType["INCOMING"] = "Incoming";
	TxFilterType["MULTISIG"] = "Outgoing";
	TxFilterType["MODULE"] = "Module-based";
	return TxFilterType;
}({});
export const _omitNullish = (data) => {
	return Object.fromEntries(Object.entries(data).filter(([, value]) => {
		return value !== "" && value != null;
	}));
};
export const _isValidTxFilterType = (type) => {
	return !!type && Object.values(TxFilterType).includes(type);
};
export const isTransfersOnlyFilter = ({ type, filter }) => {
	return type === TxFilterType.MULTISIG && "transfers" in filter && filter.transfers === "true";
};
// The transfers route can't filter by amount or nonce
export const toTransfersFilter = ({ type, filter }) => {
	const { value: _value, nonce: _nonce, ...rest } = filter;
	return {
		type,
		filter: {
			...rest,
			transfers: "true"
		}
	};
};
export const toAddressCalledFilter = ({ type, filter }) => {
	const { transfers: _transfers, token_address: _tokenAddress, ...rest } = filter;
	return {
		type,
		filter: rest
	};
};
const withoutChainPrefix = (address) => {
	return address ? parsePrefixedAddress(address).address : undefined;
};
// A hand-edited URL can carry prefixed addresses, e.g. `?to=eth:0x…`
const withoutChainPrefixes = (filter) => ({
	...filter,
	to: withoutChainPrefix(filter.to),
	..."token_address" in filter && { token_address: withoutChainPrefix(filter.token_address) }
});
export const _isModuleFilter = (filter) => {
	return "module" in filter;
};
// The query string is user-editable, so drop a nonsense date rather than seeding the form with it
const parseFilterDate = (value) => {
	if (!value) return null;
	const date = new Date(value);
	return isValid(date) ? date : null;
};
export const txFilter = {
	parseUrlQuery: ({ type, ...filter }) => {
		if (!_isValidTxFilterType(type)) return null;
		return {
			type,
			filter
		};
	},
	parseFormData: ({ type, ...formData }) => {
		const filter = _omitNullish({
			...formData,
			execution_date__gte: formData.execution_date__gte ? startOfDay(formData.execution_date__gte).toISOString() : undefined,
			execution_date__lte: formData.execution_date__lte ? endOfDay(formData.execution_date__lte).toISOString() : undefined,
			value: formData.value,
			transfers: formData.transfers ? "true" : undefined
		});
		return {
			type,
			filter
		};
	},
	formatUrlQuery: ({ type, filter }) => {
		return {
			type,
			...filter
		};
	},
	formatFormData: (txFilterData) => {
		const { type, filter } = txFilterData;
		const isModule = _isModuleFilter(filter);
		return {
			type,
			...filter,
			transfers: isTransfersOnlyFilter(txFilterData),
			execution_date__gte: isModule ? null : parseFilterDate(filter.execution_date__gte),
			execution_date__lte: isModule ? null : parseFilterDate(filter.execution_date__lte),
			value: isModule ? "" : filter.value
		};
	}
};
export const useTxFilter = () => {
	const router = useRouter();
	const safeLinkQuery = useSafeLinkQuery();
	const filter = useMemo(() => txFilter.parseUrlQuery(router.query), [router.query]);
	const setQuery = (filter) => {
		router.push({
			pathname: router.pathname,
			query: {
				...safeLinkQuery,
				...filter && txFilter.formatUrlQuery(filter)
			}
		});
	};
	return [filter, setQuery];
};
/** The URL filter, with a "Who was paid" search falling back to "Address called" on a chain without it */
export const useSupportedTxFilter = () => {
	const [filter, setFilter] = useTxFilter();
	const hasOutgoingTransfers = useHasFeature(FEATURES.OUTGOING_TRANSFERS_FILTER);
	const supportedFilter = useMemo(() => filter && !hasOutgoingTransfers && isTransfersOnlyFilter(filter) ? toAddressCalledFilter(filter) : filter, [filter, hasOutgoingTransfers]);
	return [supportedFilter, setFilter];
};
export const fetchFilteredTxHistory = async (chainId, safeAddress, filterData, hideUntrustedTxs, hideImitationTxs, pageUrl) => {
	const fetchPage = () => {
		const filter = withoutChainPrefixes(filterData.filter);
		switch (filterData.type) {
			case TxFilterType.INCOMING: {
				return getIncomingTransfers(chainId, safeAddress, {
					trusted: hideUntrustedTxs,
					execution_date__gte: "execution_date__gte" in filter ? filter.execution_date__gte : undefined,
					execution_date__lte: "execution_date__lte" in filter ? filter.execution_date__lte : undefined,
					to: filter.to,
					value: "value" in filter ? filter.value : undefined,
					token_address: "token_address" in filter ? filter.token_address : undefined
				}, pageUrl);
			}
			case TxFilterType.MULTISIG: {
				if (isTransfersOnlyFilter(filterData)) {
					return getOutgoingTransfers(chainId, safeAddress, {
						trusted: hideUntrustedTxs,
						execution_date__gte: "execution_date__gte" in filter ? filter.execution_date__gte : undefined,
						execution_date__lte: "execution_date__lte" in filter ? filter.execution_date__lte : undefined,
						to: filter.to,
						token_address: "token_address" in filter ? filter.token_address : undefined
					}, pageUrl);
				}
				return getMultisigTransactions(chainId, safeAddress, {
					execution_date__gte: "execution_date__gte" in filter ? filter.execution_date__gte : undefined,
					execution_date__lte: "execution_date__lte" in filter ? filter.execution_date__lte : undefined,
					to: filter.to,
					value: "value" in filter ? filter.value : undefined,
					nonce: "nonce" in filter ? filter.nonce : undefined,
					executed: "executed" in filter ? filter.executed : "true"
				}, pageUrl);
			}
			case TxFilterType.MODULE: {
				return getModuleTransactions(chainId, safeAddress, {
					to: filter.to,
					module: "module" in filter ? filter.module : undefined,
					transaction_hash: "transaction_hash" in filter ? filter.transaction_hash : undefined
				}, pageUrl);
			}
			default: {
				return { results: [] };
			}
		}
	};
	return await fetchPage();
};
