import { AppRoutes } from "../config/routes.js";
import { withSpaceId } from "../hooks/useUrlSpaceId.js";
export const getTxLink = (txId, chain, safeAddress, spaceId) => {
	return {
		href: {
			pathname: AppRoutes.transactions.tx,
			query: withSpaceId({
				id: txId,
				safe: `${chain?.shortName}:${safeAddress}`
			}, spaceId)
		},
		title: "View transaction"
	};
};
