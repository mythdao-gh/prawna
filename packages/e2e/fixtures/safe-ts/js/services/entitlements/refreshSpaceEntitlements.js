import { cgwApi as entitlementsApi } from "../../@safe-global/store/gateway/AUTO_GENERATED/entitlements.js";
/** Forces a fetch instead of invalidating the tag, so the caller gets the fresh entitlements back. */
export const refreshSpaceEntitlements = (dispatch, spaceId) => dispatch(entitlementsApi.endpoints.entitlementsGetEntitlementsV1.initiate({ spaceId }, {
	subscribe: false,
	forceRefetch: true
}));
