import { useMemo } from "../../stubs/react.js";
import { useRoles } from "./useRoles.js";
import { useRoleProps } from "./useRoleProps.js";
import { getRolePermissions } from "../getRolePermissions.js";
import useSafeInfo from "../../hooks/useSafeInfo.js";
import useWallet from "../../hooks/wallets/useWallet.js";
/**
* Hook to get the result of a permission check for the current user based on the Safe and the connected wallet.
* @param permission Permission to check.
* @param props Specific props to pass to the permission function (only required if configured for the permission).
* @returns Object with the result of the permission check for each role that the user has.
*/
export const usePermission = (permission, ...[props]) => {
	const userRoles = useRoles();
	const roleProps = useRoleProps();
	const { safe } = useSafeInfo();
	const wallet = useWallet();
	const userPermissions = useMemo(() => {
		return getRolePermissions(userRoles, {
			safe,
			wallet
		}, roleProps);
	}, [
		userRoles,
		roleProps,
		safe,
		wallet
	]);
	const permissionPerRole = useMemo(() => {
		return Object.entries(userPermissions).reduce((acc, [role, permissions]) => {
			const permissionValue = permissions?.[permission];
			if (permissionValue === undefined) {
				// No permission defined for the role
				return acc;
			}
			if (typeof permissionValue === "function") {
				// Evaluate the permission function with the given props
				return {
					...acc,
					[role]: permissionValue(props)
				};
			}
			// Return the permission value (boolean) as is
			return {
				...acc,
				[role]: permissionValue
			};
		}, {});
	}, [
		userPermissions,
		permission,
		props
	]);
	return permissionPerRole;
};
