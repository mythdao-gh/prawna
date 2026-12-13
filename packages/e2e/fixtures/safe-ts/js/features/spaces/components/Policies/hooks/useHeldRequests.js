import { useMemo } from "../../../../../stubs/react.js";
import { sameAddress } from "../../../../../@safe-global/utils/utils/addresses.js";
import { useSpacePoliciesGetPendingPoliciesV1Query } from "../../../../../store/api/gateway/spacePolicies.js";
import { useCurrentSpaceId } from "../../../public/hooks/useCurrentSpaceId.js";
/** Every guard policy type, so that CGW lists every request of the guard, whatever its rules set. */
const GUARD_POLICY_TYPES = [
	"allow",
	"deny",
	"cosigner",
	"erc20-transfer",
	"multisend",
	"native-transfer"
];
/**
* The roots of the requests that the guard holds for the Safe: requested, and neither applied nor withdrawn. CGW reads
* them from the policy indexer, and gives such a request its `readyAt`.
*/
export const useHeldRequests = (chainId, safeAddress, guardAddress) => {
	const spaceId = useCurrentSpaceId();
	const skip = !spaceId || !chainId || !safeAddress || !guardAddress;
	const { currentData, error } = useSpacePoliciesGetPendingPoliciesV1Query({
		spaceId: spaceId ?? "",
		types: GUARD_POLICY_TYPES,
		safes: [`${chainId}:${safeAddress}`]
	}, {
		skip,
		refetchOnMountOrArgChange: true
	});
	const roots = useMemo(() => {
		if (!currentData || !guardAddress) return;
		return currentData.flatMap((change) => change.kind === "delayed-guard-policies" && change.readyAt !== null && change.guard !== null && sameAddress(change.guard, guardAddress) && sameAddress(change.safe.address, safeAddress) ? [change.root] : []);
	}, [
		currentData,
		guardAddress,
		safeAddress
	]);
	return {
		roots,
		error: skip ? undefined : error
	};
};
