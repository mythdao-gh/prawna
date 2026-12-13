import { useAppSelector } from "../../../../store/index.js";
import { isAuthenticated } from "../../../../store/authSlice.js";
import { useSpacesGetV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { isSpaceAtSafeLimit } from "../../../../utils/spaces.js";
import { useCurrentSpaceId } from "./useCurrentSpaceId.js";
import { useSpaceSafeLimit } from "./useSpaceSafeLimit.js";
/**
* Number of Safe accounts already in the given space, or undefined when there
* is no space id or the count is unknown (e.g. spaces not yet loaded). Callers
* that act on a specific space (e.g. the space POST target) must pass that same
* id here rather than relying on the current-space resolution.
*/
export const useSpaceSafeCount = (spaceId) => {
	const isSiweAuthenticated = useAppSelector(isAuthenticated);
	const { data: spaces } = useSpacesGetV1Query(undefined, { skip: !isSiweAuthenticated });
	if (spaceId === null) return undefined;
	return spaces?.find((s) => s.uuid === spaceId)?.safeCount;
};
/**
* Number of Safe accounts already in the current space, or undefined when there
* is no current space or the count is unknown (e.g. spaces not yet loaded).
*/
export const useCurrentSpaceSafeCount = () => {
	return useSpaceSafeCount(useCurrentSpaceId());
};
/** New Safes can still be created at the limit but won't be added to the space, so callers warn upfront. */
export const useIsCurrentSpaceAtSafeLimit = () => {
	const spaceId = useCurrentSpaceId();
	const safeCount = useSpaceSafeCount(spaceId);
	const { limit } = useSpaceSafeLimit(spaceId);
	return isSpaceAtSafeLimit(safeCount, limit);
};
