import { usePermission } from "./usePermission.js";
/**
* Hook to check if the current user has a specific permission.
* @param permission Permission to check.
* @param props Specific props to pass to the permission function (only required if configured for the permission).
* @returns Boolean indicating if the user has the permission.
*/
export const useHasPermission = (permission, ...props) => {
	const permissions = usePermission(permission, ...props);
	return Object.values(permissions).some((flag) => flag);
};
