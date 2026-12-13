import { useMemo } from "../../../../stubs/react.js";
import { useSpaceSafesGetV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { useAppSelector } from "../../../../store/index.js";
import { isAuthenticated } from "../../../../store/authSlice.js";
import { useIsSafeProEnabled } from "../../../../hooks/useIsSafeProEnabled.js";
import useSafeInfo from "../../../../hooks/useSafeInfo.js";
import { useCurrentSpaceId } from "./useCurrentSpaceId.js";
import { useSpacePlan } from "../../hooks/useSpacePlan.js";
/** The sponsored-transactions allowance of the Workspace the current Safe belongs to, if it belongs to one. */
export const useSafeSponsoredTxs = () => {
	const isEnabled = useIsSafeProEnabled();
	const isSignedIn = useAppSelector(isAuthenticated);
	const { safe, safeAddress } = useSafeInfo();
	const currentSpaceId = useCurrentSpaceId();
	// Only the current Workspace counts, whatever other Workspaces hold the Safe: one lookup, not one per Workspace.
	const shouldLookup = isEnabled && isSignedIn && Boolean(currentSpaceId && safeAddress && safe.chainId);
	const { currentData: spaceSafes, isFetching: isSafesFetching, isError: isSafesError } = useSpaceSafesGetV1Query({ spaceId: currentSpaceId ?? "" }, { skip: !shouldLookup });
	const isSafesLoading = shouldLookup && isSafesFetching && !spaceSafes;
	const isSafeInSpace = useMemo(() => (spaceSafes?.safes[safe.chainId] ?? []).some((address) => sameAddress(address, safeAddress)), [
		spaceSafes,
		safe.chainId,
		safeAddress
	]);
	const spaceId = shouldLookup && isSafeInSpace ? currentSpaceId : null;
	const { plan, sponsoredTxs, isLoading: isPlanLoading, isError: isPlanError } = useSpacePlan(spaceId);
	const isPro = isEnabled && spaceId !== null && plan !== null && sponsoredTxs !== null;
	const left = isPro && sponsoredTxs.quota !== null ? Math.max(sponsoredTxs.quota - sponsoredTxs.used, 0) : null;
	return {
		isEnabled,
		isPro,
		meter: isPro ? sponsoredTxs : null,
		left,
		spaceId: isPro ? spaceId : null,
		canSponsor: isPro && (left === null || left > 0),
		isLoading: isEnabled && (isSafesLoading || spaceId !== null && isPlanLoading),
		isError: isEnabled && (shouldLookup && isSafesError || spaceId !== null && isPlanError)
	};
};
