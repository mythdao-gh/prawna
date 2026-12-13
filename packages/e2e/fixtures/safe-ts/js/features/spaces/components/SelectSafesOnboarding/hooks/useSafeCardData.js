import { isMultiChainSafeItem } from "../../../../../hooks/safes/isMultiChainSafeItem.js";
import { useSafeItemData } from "../../../../myAccounts/public/hooks/useSafeItemData.js";
import { useMultiAccountItemData } from "../../../../myAccounts/public/hooks/useMultiAccountItemData.js";
const useSafeCardData = (safe) => {
	const isMultiChain = isMultiChainSafeItem(safe);
	const singleData = useSafeItemData(isMultiChain ? safe.safes[0] : safe);
	const multiData = useMultiAccountItemData(isMultiChain ? safe : {
		address: "",
		safes: []
	});
	if (isMultiChain) {
		const { name, totalFiatValue, sharedSetup, deployedChainIds, isFullyUndeployed, isActivating } = multiData;
		return {
			name,
			fiatValue: totalFiatValue?.toString(),
			threshold: sharedSetup?.threshold ?? 0,
			ownersCount: sharedSetup?.owners.length ?? 0,
			chainIds: deployedChainIds,
			elementRef: undefined,
			isUndeployed: isFullyUndeployed,
			isActivating
		};
	}
	const { name, threshold, owners, safeOverview, elementRef, undeployedSafe, isActivating } = singleData;
	return {
		name,
		fiatValue: safeOverview?.fiatTotal,
		threshold,
		ownersCount: owners.length,
		chainIds: [safe.chainId],
		elementRef,
		isUndeployed: !!undeployedSafe,
		isActivating
	};
};
export default useSafeCardData;
