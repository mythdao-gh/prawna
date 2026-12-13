import { useMemo } from "../../../../../../stubs/react.js";
import { isActiveAllowlistPolicy } from "../../../../../../@safe-global/views/features/spaces/components/Policies/types.js";
import useChains from "../../../../../../hooks/useChains.js";
import { useAppSelector } from "../../../../../../store/index.js";
import { isAuthenticated } from "../../../../../../store/authSlice.js";
import { useSpacePoliciesGetActivePoliciesV1Query } from "../../../../../../store/api/gateway/spacePolicies.js";
import { useCurrentSpaceId } from "../../../../public/hooks/useCurrentSpaceId.js";
import { TABLE_POLICY_TYPES, toActiveRows } from "../../hooks/useSpacePolicies.js";
const NO_SAFES = [];
/** The Safes whose recipient allowlist is in force: its guard, in the transaction slot, refuses any spending limit change. */
export const useActiveAllowlistSafes = () => {
	const spaceId = useCurrentSpaceId();
	const isUserSignedIn = useAppSelector(isAuthenticated);
	const { configs: chains } = useChains();
	const { currentData, isLoading } = useSpacePoliciesGetActivePoliciesV1Query({
		spaceId: spaceId ?? "",
		types: TABLE_POLICY_TYPES
	}, { skip: !isUserSignedIn || !spaceId });
	const safes = useMemo(() => currentData ? toActiveRows(currentData, chains).filter((policy) => isActiveAllowlistPolicy(policy) && policy.enabled).map((policy) => policy.safe) : NO_SAFES, [currentData, chains]);
	return {
		safes,
		isLoading: !!isLoading
	};
};
