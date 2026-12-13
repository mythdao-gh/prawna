import { PermissionStatus } from "../../../@safe-global/views/components/safe-apps/types.js";
import useLocalStorage from "../../../services/local-storage/useLocalStorage.js";
import { useCallback } from "../../../stubs/react.js";
import { trimTrailingSlash } from "../../../utils/url.js";
const BROWSER_PERMISSIONS = "SafeApps__browserPermissions";
const useBrowserPermissions = () => {
	const [permissions = {}, setPermissions] = useLocalStorage(BROWSER_PERMISSIONS);
	const getPermissions = useCallback((origin) => {
		return permissions[trimTrailingSlash(origin)] || [];
	}, [permissions]);
	const updatePermission = useCallback((origin, changeset) => {
		const appUrl = trimTrailingSlash(origin);
		setPermissions({
			...permissions,
			[appUrl]: permissions[appUrl].map((p) => {
				const change = changeset.find((change) => change.feature === p.feature);
				if (change) {
					p.status = change.selected ? PermissionStatus.GRANTED : PermissionStatus.DENIED;
				}
				return p;
			})
		});
	}, [permissions, setPermissions]);
	const removePermissions = useCallback((origin) => {
		delete permissions[trimTrailingSlash(origin)];
		setPermissions({ ...permissions });
	}, [permissions, setPermissions]);
	const addPermissions = useCallback((origin, selectedPermissions) => {
		setPermissions({
			...permissions,
			[trimTrailingSlash(origin)]: selectedPermissions
		});
	}, [permissions, setPermissions]);
	const getAllowedFeaturesList = useCallback((origin) => {
		return getPermissions(origin).filter(({ status }) => status === PermissionStatus.GRANTED).map((permission) => permission.feature).join("; ");
	}, [getPermissions]);
	return {
		permissions,
		getPermissions,
		updatePermission,
		addPermissions,
		removePermissions,
		getAllowedFeaturesList
	};
};
export { useBrowserPermissions };
