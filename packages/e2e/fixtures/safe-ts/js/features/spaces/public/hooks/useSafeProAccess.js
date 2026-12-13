import { useMemo } from "../../../../stubs/react.js";
import { useSpaceSafesGetV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { useAppSelector } from "../../../../store/index.js";
import { isAuthenticated } from "../../../../store/authSlice.js";
import { useIsSafeProEnabled } from "../../../../hooks/useIsSafeProEnabled.js";
import useChainId from "../../../../hooks/useChainId.js";
import useSafeAddress from "../../../../hooks/useSafeAddress.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { isLivePlanStatus } from "../../hooks/billing/subscription.js";
import { useCurrentSpaceId } from "./useCurrentSpaceId.js";
import { useSpacePlan } from "../../hooks/useSpacePlan.js";
/** Pro features need the Safe in the current Workspace with a live plan; all stays open while SAFE_PRO is off. */
export const useSafeProAccess = () => {
	const isSafePro = useIsSafeProEnabled();
	const isSignedIn = useAppSelector(isAuthenticated);
	const spaceId = useCurrentSpaceId();
	const chainId = useChainId();
	const safeAddress = useSafeAddress();
	const { currentData: spaceSafes, isLoading: isSafesLoading } = useSpaceSafesGetV1Query({ spaceId: spaceId ?? "" }, { skip: !isSafePro || !isSignedIn || !spaceId });
	const { status, isLoading: isPlanLoading } = useSpacePlan(spaceId);
	const isSafeInSpace = useMemo(() => (spaceSafes?.safes[chainId] ?? []).some((address) => sameAddress(address, safeAddress)), [
		spaceSafes,
		chainId,
		safeAddress
	]);
	if (!isSafePro) return {
		hasProFeatures: true,
		isSafePro,
		isLoading: false,
		spaceId: null
	};
	return {
		hasProFeatures: isSafeInSpace && isLivePlanStatus(status),
		isSafePro,
		isLoading: isSafesLoading || isPlanLoading,
		// The Workspace an upgrade would apply to: the current one, and only while it holds this Safe.
		spaceId: isSafeInSpace ? spaceId : null
	};
};
