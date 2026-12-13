import { EIP155, BlockedBridges, WarnedBridges, WarnedBridgeNames } from "../public/constants.js";
import { getEip155ChainId, isPairingUri } from "../../../@safe-global/utils/features/walletconnect/utils.js";
export { isPairingUri, getEip155ChainId };
export const stripEip155Prefix = (eip155Address) => {
	return eip155Address.split(":").pop() ?? "";
};
export const getSupportedEip155ChainIds = (requiredNamespaces, optionalNamespaces) => {
	const requiredChains = requiredNamespaces[EIP155]?.chains ?? [];
	const optionalChains = optionalNamespaces[EIP155]?.chains ?? [];
	return requiredChains.concat(optionalChains);
};
export const getSupportedChainIds = (configs, { requiredNamespaces, optionalNamespaces }) => {
	const supportedEip155ChainIds = getSupportedEip155ChainIds(requiredNamespaces, optionalNamespaces);
	return configs.filter((chain) => {
		const eipChainId = getEip155ChainId(chain.chainId);
		return supportedEip155ChainIds.includes(eipChainId);
	}).map((chain) => chain.chainId);
};
export const isUnsupportedChain = (session, chainId) => {
	const supportedEip155ChainIds = getSupportedEip155ChainIds(session.requiredNamespaces, session.optionalNamespaces);
	const eipChainId = getEip155ChainId(chainId);
	return !supportedEip155ChainIds.includes(eipChainId);
};
// Bridge enforces the same address on destination chain
export const isBlockedBridge = (origin) => {
	return BlockedBridges.some((bridge) => origin.includes(bridge));
};
// Bridge defaults to same address on destination chain but allows changing it
export const isWarnedBridge = (origin, name) => {
	return WarnedBridges.some((bridge) => origin.includes(bridge)) || WarnedBridgeNames.includes(name);
};
export const getPeerName = (peer) => {
	return peer.metadata?.name || peer.metadata?.url || "";
};
export const splitError = (message) => {
	return message.split(/: (.+)/).slice(0, 2);
};
// WalletConnect deletes a proposal when it expires and reports it only through these messages
const EXPIRED_PROPOSAL_MESSAGES = [
	"expired. proposal id",
	"record was recently deleted",
	"no matching key"
];
export const isExpiredProposalError = (error) => {
	const message = error.message.toLowerCase();
	return EXPIRED_PROPOSAL_MESSAGES.some((expiredMessage) => message.includes(expiredMessage));
};
