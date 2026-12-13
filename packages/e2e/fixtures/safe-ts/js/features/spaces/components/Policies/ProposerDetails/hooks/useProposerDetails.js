import { ProposerStatus } from "../../../../../../@safe-global/views/features/spaces/components/Policies/ProposerDrawer/variants/types.js";
import { useActiveProposer } from "./useActiveProposer.js";
/** Nothing in the payload marks a proposer as pending yet, so only `enabled` decides. */
export const getProposerStatus = (policy) => policy.enabled ? ProposerStatus.ACTIVE : ProposerStatus.NOT_ACTIVATED;
/** Hooks cannot be called conditionally, so every variant is built and the policy's status picks one. */
export const useProposerDetails = (args) => {
	const active = useActiveProposer(args);
	const byStatus = {
		[ProposerStatus.ACTIVE]: active,
		// TODO: build the PENDING and NOT_ACTIVATED variants once CGW sends the grant's signatures, threshold and expiry.
		[ProposerStatus.PENDING]: active,
		[ProposerStatus.NOT_ACTIVATED]: active
	};
	return byStatus[getProposerStatus(args.policy)];
};
