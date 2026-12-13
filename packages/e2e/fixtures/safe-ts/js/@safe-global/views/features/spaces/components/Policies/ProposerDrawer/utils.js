import { ProposerStatus } from "./variants/types.js";
const POLICY_STATUS = {
	[ProposerStatus.ACTIVE]: "active",
	[ProposerStatus.PENDING]: "pending",
	[ProposerStatus.NOT_ACTIVATED]: "not-activated"
};
export const toPolicyStatus = (status) => POLICY_STATUS[status];
