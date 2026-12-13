import { useMemo } from "../stubs/react.js";
import { useNestedSafeOwners } from "./useNestedSafeOwners.js";
export const useIsNestedSafeOwner = () => {
	const nestedOwners = useNestedSafeOwners();
	return useMemo(() => nestedOwners && nestedOwners.length > 0, [nestedOwners]);
};
