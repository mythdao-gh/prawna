import { getRtkQueryErrorMessage } from "../../../../utils/rtkQuery.js";
import { isSmartContract } from "../../../../utils/wallets.js";
import { cgwApi as counterfactualSafesApi } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/counterfactual-safes.js";
import { cgwApi as spacesApi } from "../../../../@safe-global/store/gateway/AUTO_GENERATED/spaces.js";
import { addOrUpdateSafe } from "../../../../store/addedSafesSlice.js";
import { defaultSafeInfo } from "../../../../@safe-global/store/slices/SafeInfo/utils.js";
import { toBackendDto } from "../../services/counterfactualSafeMapper.js";
import { replayCounterfactualSafeDeployment } from "./safeDeployment.js";
import { enqueuePendingCfDelete } from "../store/pendingCfDeletesSlice.js";
import { removeUndeployedSafe } from "../store/undeployedSafesSlice.js";
import { showNotification } from "../../../../store/notificationsSlice.js";
import { isSpaceAtSafeLimit } from "../../../../utils/spaces.js";
import { getQuotaExceededError } from "../../../../@safe-global/utils/services/quotaErrors.js";
/**
* Single code path for creating a counterfactual safe: persist to backend
* (user + optional space), then update local Redux. Used by both the initial
* safe-creation review step and the add-another-network flow so that any
* future backend endpoint added to the create path is automatically covered
* for the add-network path (and vice versa).
*
* Returns ok=true only when every required call succeeded. On ok=false the
* caller must NOT proceed with navigation/analytics/etc — the safe has not
* been persisted anywhere.
*/
export const persistCounterfactualSafe = async ({ chainId, safeAddress, props, name, payMethod, spaceId, isUserAuthenticated, isAdminOfActiveSpace, spaceSafeCount, spaceSafeLimit, holdsSeatInSpace, isMultiChainCreation, chainIdsToAddToSpace = [chainId], provider, dispatch }) => {
	// Client-side deploy check, unauth path only — authed users get a 409 from the
	// backend instead (handled below). Skip without a provider; fail open on error.
	if (provider && !isUserAuthenticated) {
		let isDeployed = false;
		try {
			isDeployed = await isSmartContract(safeAddress, provider);
		} catch {}
		if (isDeployed) {
			return recoverAlreadyDeployed({
				chainId,
				safeAddress,
				props,
				name,
				dispatch
			});
		}
	}
	// 1. Save to backend (blocking). Unauth users fall back to local-only —
	//    matches pre-backend-sync behavior and avoids creating orphan entries
	//    that can never be cleaned up server-side.
	if (isUserAuthenticated) {
		const dto = toBackendDto(chainId, safeAddress, props);
		const userResult = await dispatch(counterfactualSafesApi.endpoints.counterfactualSafesCreateV1.initiate({ createCounterfactualSafesDto: { safes: [dto] } }));
		if ("error" in userResult) {
			// CGW rejects an already-deployed Safe with 409. Treat it like the client
			// guard: add the Safe to My accounts as deployed and skip CF creation,
			// rather than surfacing it as a hard failure.
			if (isConflict(userResult.error)) {
				return recoverAlreadyDeployed({
					chainId,
					safeAddress,
					props,
					name,
					dispatch
				});
			}
			return {
				ok: false,
				error: toPersistError(userResult.error)
			};
		}
		if (spaceId !== null && chainIdsToAddToSpace.length > 0) {
			if (!isAdminOfActiveSpace) {
				// Backend gates this endpoint on admin role and would 403. Inform the
				// user — the safe is still persisted at the user level above.
				dispatch(showNotification({
					variant: "info",
					groupKey: "cf-safe-space-skipped",
					message: "Safe added to your accounts — ask an admin to add it to the Workspace"
				}));
			} else if (!holdsSeatInSpace && isSpaceAtSafeLimit(spaceSafeCount, spaceSafeLimit)) {
				// The plan has no seat left, so the Safe stays in My accounts (the chooser said so upfront).
				dispatch(showNotification({
					variant: "warning",
					groupKey: "cf-safe-space-limit",
					message: seatLimitMessage(spaceSafeLimit)
				}));
			} else {
				const spaceResult = await dispatch(spacesApi.endpoints.spaceSafesCreateV1.initiate({
					spaceId,
					createSpaceSafesDto: { safes: chainIdsToAddToSpace.map((id) => ({
						chainId: id,
						address: safeAddress
					})) }
				}));
				if ("error" in spaceResult) {
					// Stale cached count (another admin filled the seats); seats are per address, so a 402 never splits a batch.
					const quotaExceeded = getQuotaExceededError(spaceResult.error);
					if (quotaExceeded) {
						dispatch(showNotification({
							variant: "warning",
							groupKey: "cf-safe-space-limit",
							message: seatLimitMessage(quotaExceeded.quota || spaceSafeLimit)
						}));
					} else if (isLimitRejection(spaceResult.error)) {
						// Legacy 400 from a space without a plan: the static cap counts rows, not seats.
						dispatch(showNotification({
							variant: "warning",
							groupKey: "cf-safe-space-limit",
							message: toSpaceError(spaceResult.error).message
						}));
						// In a multi-chain batch the safe genuinely wasn't attached on this
						// chain. Roll back the user-level entry and report failure so the
						// caller doesn't record this chain as successfully created.
						if (isMultiChainCreation) {
							const rollbackResult = await dispatch(counterfactualSafesApi.endpoints.counterfactualSafesDeleteV1.initiate({ deleteCounterfactualSafesDto: { safes: [{
								chainId,
								address: safeAddress
							}] } }));
							if ("error" in rollbackResult) {
								dispatch(enqueuePendingCfDelete({
									chainId,
									address: safeAddress
								}));
							}
							return {
								ok: false,
								error: toSpaceError(spaceResult.error)
							};
						}
					} else {
						// Roll back the user-level entry so the backend doesn't end up with
						// a safe that the user "created" but failed to associate with their
						// active space.
						const rollbackResult = await dispatch(counterfactualSafesApi.endpoints.counterfactualSafesDeleteV1.initiate({ deleteCounterfactualSafesDto: { safes: [{
							chainId,
							address: safeAddress
						}] } }));
						if ("error" in rollbackResult) {
							// Rollback also failed — orphan now exists server-side. Queue the
							// cleanup so the next sign-in's sync flushes it, otherwise the GET
							// would re-surface the orphan locally as "Not activated".
							dispatch(enqueuePendingCfDelete({
								chainId,
								address: safeAddress
							}));
						}
						return {
							ok: false,
							error: toSpaceError(spaceResult.error)
						};
					}
				}
			}
		}
	}
	// 2. Add to Redux only after backend has confirmed (or is skipped for
	//    unauth users). Keeps local state in sync with the backend.
	replayCounterfactualSafeDeployment(chainId, safeAddress, props, name, dispatch, payMethod);
	return { ok: true };
};
/**
* The Safe is already deployed, so store it as a regular deployed Safe in My
* accounts (not counterfactual, which shows "Not activated") and drop any stale
* undeployed entry.
*/
function recoverAlreadyDeployed({ chainId, safeAddress, props, name, dispatch }) {
	dispatch(addOrUpdateSafe({ safe: {
		...defaultSafeInfo,
		chainId,
		address: {
			value: safeAddress,
			name
		},
		threshold: Number(props.safeAccountConfig.threshold),
		owners: props.safeAccountConfig.owners.map((owner) => ({ value: owner }))
	} }));
	dispatch(removeUndeployedSafe({
		chainId,
		address: safeAddress
	}));
	return {
		ok: true,
		skipped: "already-deployed"
	};
}
function seatLimitMessage(limit) {
	const seats = typeof limit === "number" ? `limit of ${limit} Safe accounts` : "seat limit";
	return `Safe created in My accounts. The Workspace is at its ${seats}, so it wasn't added there.`;
}
function isConflict(error) {
	return error?.status === 409;
}
function toSpaceError(error) {
	const fallback = "Failed to add Safe account to Workspace";
	return new Error(error ? getRtkQueryErrorMessage(error) || fallback : fallback);
}
/** Matches the CGW limit message, e.g. "This space only allows a maximum of 40 safe accounts...".
*  Other 400s (validation, malformed payload) must keep the rollback path. */
function isLimitRejection(error) {
	const { status, data } = error ?? {};
	return status === 400 && typeof data?.message === "string" && /maximum of \d+/i.test(data.message);
}
function toPersistError(error) {
	// 409 (already deployed) is handled upstream via recoverAlreadyDeployed, so it
	// never reaches here — any error at this point is a genuine persist failure.
	const fallback = "Failed to save Safe account to backend";
	return new Error(error ? getRtkQueryErrorMessage(error) || fallback : fallback);
}
