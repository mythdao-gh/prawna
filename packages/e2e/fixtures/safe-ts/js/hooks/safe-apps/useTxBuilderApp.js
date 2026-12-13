import { IS_PRODUCTION } from "../../config/constants.js";
import { AppRoutes } from "../../config/routes.js";
import { useSafeLinkQuery } from "../useSafeLinkQuery.js";
const TX_BUILDER_URL = IS_PRODUCTION ? "https://apps-portal.safe.global/tx-builder" : "https://tx-builder.staging.5afe.dev";
export const useTxBuilderApp = () => {
	const safeLinkQuery = useSafeLinkQuery();
	return { link: {
		pathname: AppRoutes.apps.open,
		query: {
			...safeLinkQuery,
			appUrl: TX_BUILDER_URL
		}
	} };
};
