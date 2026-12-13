import { useEffect } from "../../../../stubs/react.js";
import { useRouter } from "../../../../stubs/next.js";
import { useHasFeature } from "../../../../hooks/useChains.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
import { AppRoutes } from "../../../../config/routes.js";
import { withSpaceId } from "../../../../hooks/useUrlSpaceId.js";
/**
* Redirect away from the Security Hub page when `FEATURES.SECURITY_HUB` is disabled
* on the current chain, landing the user back on the Space home.
*/
const useSecurityHubFeatureRedirect = () => {
	const router = useRouter();
	const isSecurityHubEnabled = useHasFeature(FEATURES.SECURITY_HUB);
	useEffect(() => {
		if (isSecurityHubEnabled === false) {
			router.push({
				pathname: AppRoutes.spaces.index,
				query: withSpaceId({}, router.query.spaceId)
			});
		}
	}, [isSecurityHubEnabled, router]);
};
export default useSecurityHubFeatureRedirect;
