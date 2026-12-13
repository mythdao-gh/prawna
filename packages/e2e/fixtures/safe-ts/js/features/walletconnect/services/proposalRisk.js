import { isSafePassApp } from "../../../services/safe-apps/utils.js";
import { getPeerName, getSupportedChainIds, isBlockedBridge, isWarnedBridge } from "./utils.js";
export const getProposalRisk = (proposal, configs, chainId) => {
	const { isScam, origin, validation } = proposal.verifyContext.verified;
	const chainIds = getSupportedChainIds(configs, proposal.params);
	return {
		chainIds,
		isUnsupportedChain: !chainIds.includes(chainId),
		isBlocked: Boolean(isScam) || isBlockedBridge(origin),
		isHighRisk: validation === "INVALID" || isWarnedBridge(origin, getPeerName(proposal.params.proposer)),
		isVerified: validation === "VALID",
		isSafePass: isSafePassApp(origin)
	};
};
/** Whether the connection form has something the user must see before connecting */
export const needsConnectionForm = (risk, sanctionedAddress) => !risk.isVerified || risk.isBlocked || risk.isHighRisk || risk.isUnsupportedChain || risk.isSafePass && Boolean(sanctionedAddress);
