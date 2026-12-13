import rolePermissionConfig from "./config.js";
/**
* Get the PermissionSet for multiple roles with the given role props object.
* @param roles Roles to get permissions for
* @param props Common props used to evaluate the permissions
* @param roleProps Object with specific parameters for the roles
* @returns Object with PermissionSet for each of the give roles that has permissions defined
*/
export const getRolePermissions = (roles, props, roleProps) => roles.reduce((acc, role) => {
	const rolePermissionsFn = rolePermissionConfig[role];
	if (!rolePermissionsFn) {
		return acc;
	}
	return {
		...acc,
		[role]: rolePermissionsFn(props, roleProps[role])
	};
}, {});
