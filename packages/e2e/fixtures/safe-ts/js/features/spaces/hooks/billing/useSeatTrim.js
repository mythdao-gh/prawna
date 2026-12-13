import { useCallback, useMemo } from "../../../../stubs/react.js";
import { useSpaceSafesDeleteV1Mutation, useSpaceSafesGetV1Query } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { getRtkQueryErrorMessage } from "../../../../utils/rtkQuery.js";
import { countSeats } from "../../../../utils/spaces.js";
export const useSeatTrim = (spaceId) => {
	const { currentData: spaceSafes } = useSpaceSafesGetV1Query({ spaceId });
	const [removeSafes, { isLoading: isTrimming, error: removeError }] = useSpaceSafesDeleteV1Mutation();
	const seatCount = useMemo(() => countSeats(Object.values(spaceSafes?.safes ?? {}).flat()), [spaceSafes]);
	const needsTrim = useCallback((seats) => seats != null && seatCount > seats, [seatCount]);
	const trim = useCallback(async (removed) => {
		if (removed.length === 0) return true;
		const result = await removeSafes({
			spaceId,
			deleteSpaceSafesDto: { safes: removed }
		});
		return !result.error;
	}, [removeSafes, spaceId]);
	const error = removeError ? getRtkQueryErrorMessage(removeError) || "We couldn’t update the Workspace. Please try again." : undefined;
	return {
		seatCount,
		needsTrim,
		trim,
		isTrimming,
		error
	};
};
