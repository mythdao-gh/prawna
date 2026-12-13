import { isAnyOf } from "../../../../stubs/@reduxjs__toolkit.js";
import { cgwApi as spacesApi } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { cgwApi as entitlementsApi } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/entitlements.js";
/** The Safes mutations don't invalidate the entitlements tag, yet they change the seats in use. */
export const spaceSafesEntitlementsListener = (listenerMiddleware) => {
	const create = spacesApi?.endpoints?.spaceSafesCreateV1?.matchFulfilled;
	const remove = spacesApi?.endpoints?.spaceSafesDeleteV1?.matchFulfilled;
	// Tests that mock the spaces module leave no endpoints to watch.
	if (!create || !remove) return;
	listenerMiddleware.startListening({
		matcher: isAnyOf(create, remove),
		effect: (_, listenerApi) => {
			listenerApi.dispatch(entitlementsApi.util.invalidateTags(["entitlements"]));
		}
	});
};
