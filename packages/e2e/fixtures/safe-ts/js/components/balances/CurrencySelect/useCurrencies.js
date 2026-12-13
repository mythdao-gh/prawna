import { useBalancesGetSupportedFiatCodesV1Query } from "../../../@safe-global/store/gateway/AUTO_GENERATED/balances.js";
const useCurrencies = () => {
	const { data } = useBalancesGetSupportedFiatCodesV1Query();
	return data;
};
export default useCurrencies;
