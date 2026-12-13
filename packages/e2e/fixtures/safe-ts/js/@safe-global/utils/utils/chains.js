import { getEip3770NetworkPrefixFromChainId, getChainIdFromEip3770NetworkPrefix } from "../../../stubs/@safe-global__protocol-kit.js";
import { getExplorerLink } from "./gateway.js";
import { getSafeSingletonDeployment } from "../../../stubs/@safe-global__safe-deployments.js";
import semverSatisfies from "../../../stubs/semver.js";
import { LATEST_SAFE_VERSION } from "../config/constants.js";
export let FEATURES = /* @__PURE__ */ function(FEATURES) {
	FEATURES["ERC721"] = "ERC721";
	FEATURES["SAFE_APPS"] = "SAFE_APPS";
	FEATURES["DOMAIN_LOOKUP"] = "DOMAIN_LOOKUP";
	FEATURES["SPENDING_LIMIT"] = "SPENDING_LIMIT";
	FEATURES["EIP1559"] = "EIP1559";
	FEATURES["SAFE_TX_GAS_OPTIONAL"] = "SAFE_TX_GAS_OPTIONAL";
	FEATURES["TX_SIMULATION"] = "TX_SIMULATION";
	FEATURES["DEFAULT_TOKENLIST"] = "DEFAULT_TOKENLIST";
	FEATURES["RELAYING"] = "RELAYING";
	FEATURES["EIP1271"] = "EIP1271";
	FEATURES["RISK_MITIGATION"] = "RISK_MITIGATION";
	FEATURES["PUSH_NOTIFICATIONS"] = "PUSH_NOTIFICATIONS";
	FEATURES["NATIVE_WALLETCONNECT"] = "NATIVE_WALLETCONNECT";
	FEATURES["RECOVERY"] = "RECOVERY";
	FEATURES["COUNTERFACTUAL"] = "COUNTERFACTUAL";
	FEATURES["DELETE_TX"] = "DELETE_TX";
	FEATURES["SPEED_UP_TX"] = "SPEED_UP_TX";
	FEATURES["SAP_BANNER"] = "SAP_BANNER";
	FEATURES["NATIVE_SWAPS"] = "NATIVE_SWAPS";
	FEATURES["NATIVE_SWAPS_USE_COW_STAGING_SERVER"] = "NATIVE_SWAPS_USE_COW_STAGING_SERVER";
	FEATURES["NATIVE_SWAPS_FEE_ENABLED"] = "NATIVE_SWAPS_FEE_ENABLED";
	FEATURES["NATIVE_SWAPS_COW"] = "NATIVE_SWAPS_COW";
	FEATURES["ZODIAC_ROLES"] = "ZODIAC_ROLES";
	FEATURES["STAKING"] = "STAKING";
	FEATURES["STAKING_PROMO"] = "STAKING_PROMO";
	FEATURES["MULTI_CHAIN_SAFE_CREATION"] = "MULTI_CHAIN_SAFE_CREATION";
	FEATURES["MULTI_CHAIN_SAFE_ADD_NETWORK"] = "MULTI_CHAIN_SAFE_ADD_NETWORK";
	FEATURES["PROPOSERS"] = "PROPOSERS";
	FEATURES["TARGETED_SURVEY"] = "TARGETED_SURVEY";
	FEATURES["BRIDGE"] = "BRIDGE";
	FEATURES["RENEW_NOTIFICATIONS_TOKEN"] = "RENEW_NOTIFICATIONS_TOKEN";
	FEATURES["TX_NOTES"] = "TX_NOTES";
	FEATURES["WORKSPACE_NOTES"] = "WORKSPACE_NOTES";
	FEATURES["NESTED_SAFES"] = "NESTED_SAFES";
	FEATURES["MASS_PAYOUTS"] = "MASS_PAYOUTS";
	FEATURES["PRIVATE_ADDRESS_BOOK"] = "PRIVATE_ADDRESS_BOOK";
	FEATURES["SECURITY_HUB"] = "SECURITY_HUB";
	FEATURES["EARN"] = "EARN";
	FEATURES["EARN_PROMO"] = "EARN_PROMO";
	FEATURES["MIXPANEL"] = "MIXPANEL";
	FEATURES["POSITIONS"] = "POSITIONS";
	FEATURES["PORTFOLIO_ENDPOINT"] = "PORTFOLIO_ENDPOINT";
	FEATURES["NATIVE_COW_SWAP_FEE_V2"] = "NATIVE_COW_SWAP_FEE_V2";
	FEATURES["CSV_TX_EXPORT"] = "CSV_TX_EXPORT";
	FEATURES["NO_FEE_NOVEMBER"] = "NO_FEE_NOVEMBER";
	FEATURES["HYPERNATIVE"] = "HYPERNATIVE";
	FEATURES["HYPERNATIVE_RELAX_GUARD_CHECK"] = "HYPERNATIVE_RELAX_GUARD_CHECK";
	FEATURES["HYPERNATIVE_QUEUE_SCAN"] = "HYPERNATIVE_QUEUE_SCAN";
	FEATURES["EURCV_BOOST"] = "EURCV_BOOST";
	FEATURES["SEND_FLOW"] = "SEND_FLOW";
	FEATURES["BATCHING"] = "BATCHING";
	FEATURES["OIDC_AUTH"] = "OIDC_AUTH";
	FEATURES["SWITCH_AUTHENTICATOR"] = "SWITCH_AUTHENTICATOR";
	FEATURES["HIDE_NATIVE_TOKEN"] = "HIDE_NATIVE_TOKEN";
	FEATURES["TEMPO_GAS_TOKEN"] = "TEMPO_GAS_TOKEN";
	FEATURES["SUPPORT_CHAT"] = "SUPPORT_CHAT";
	/** @deprecated Mobile only; the web keys on `PAY_FROM_SAFE` in the relayer's `gasPaymentOptions`. */
	FEATURES["GTF"] = "GTF";
	FEATURES["SAFE_STAKING"] = "SAFE_STAKING";
	FEATURES["SPACE_ONBOARDING_SURVEY"] = "SPACE_ONBOARDING_SURVEY";
	FEATURES["SPACE_AUDIT_LOG"] = "SPACE_AUDIT_LOG";
	FEATURES["SPACE_TRANSACTIONS"] = "SPACE_TRANSACTIONS";
	FEATURES["SPACE_ASSETS"] = "SPACE_ASSETS";
	FEATURES["WORKSPACES_ADDRESS_BOOK_V2"] = "WORKSPACES_ADDRESS_BOOK_V2";
	FEATURES["ADDRESS_POISONING_PROTECTION"] = "ADDRESS_POISONING_PROTECTION";
	FEATURES["SAFENET_CHECKS"] = "SAFENET_CHECKS";
	FEATURES["SAFE_PRO_ANNOUNCEMENT"] = "SAFE_PRO_ANNOUNCEMENT";
	FEATURES["SAFE_PRO"] = "SAFE_PRO";
	FEATURES["POLICIES"] = "POLICIES";
	FEATURES["PROPOSER_GATING"] = "PROPOSER_GATING";
	FEATURES["SPENDING_LIMIT_GATING"] = "SPENDING_LIMIT_GATING";
	FEATURES["POLICY_INDEXER_SPENDING_LIMIT"] = "POLICY_INDEXER_SPENDING_LIMIT";
	FEATURES["WC_SAFE_APP_SUGGESTION"] = "WC_SAFE_APP_SUGGESTION";
	FEATURES["TWO_FACTOR_AWARENESS_BANNER"] = "TWO_FACTOR_AWARENESS_BANNER";
	FEATURES["QUEUE_SERVICE"] = "QUEUE_SERVICE";
	FEATURES["POLICY_RECIPIENT_ALLOWLIST"] = "POLICY_RECIPIENT_ALLOWLIST";
	FEATURES["WORKSPACE_TOUR"] = "WORKSPACE_TOUR";
	FEATURES["WORKSPACE_ONBOARDING_V2"] = "WORKSPACE_ONBOARDING_V2";
	FEATURES["PORTFOLIO_SUMMARIES"] = "PORTFOLIO_SUMMARIES";
	FEATURES["OUTGOING_TRANSFERS_FILTER"] = "OUTGOING_TRANSFERS_FILTER";
	return FEATURES;
}({});
const MIN_SAFE_VERSION = "1.3.0";
export const hasFeature = (chain, feature) => {
	return chain.features.includes(feature);
};
export const NATIVE_TOKEN_DISPLAY_DEFAULT = {
	showNativeInBalances: true,
	showGasFeeEstimation: true,
	showWalletBalance: true,
	showInsufficientFundsWarning: true,
	showFeeInConfirmationText: true,
	showUndeployedNativeValue: true,
	showStablecoinFeeInfo: false
};
const HIDE_NATIVE = {
	showNativeInBalances: false,
	showGasFeeEstimation: false,
	showWalletBalance: false,
	showInsufficientFundsWarning: false,
	showFeeInConfirmationText: false,
	showUndeployedNativeValue: false,
	showStablecoinFeeInfo: true
};
/**
* Derives granular display capabilities from the HIDE_NATIVE_TOKEN chain feature.
* Use with components that already have a chain object.
* For React hooks, use useNativeTokenDisplay from apps/web/src/hooks/.
*/
export const getNativeTokenDisplay = (chain) => {
	return hasFeature(chain, FEATURES.HIDE_NATIVE_TOKEN) ? HIDE_NATIVE : NATIVE_TOKEN_DISPLAY_DEFAULT;
};
export const getBlockExplorerLink = (chain, address) => {
	if (chain.blockExplorerUriTemplate) {
		return getExplorerLink(address, chain.blockExplorerUriTemplate);
	}
};
export const getLatestSafeVersion = (chain) => {
	const recommendedVersion = chain?.recommendedMasterCopyVersion || LATEST_SAFE_VERSION;
	// For chains registered in safe-deployments, cap at the latest deployed version
	// to avoid using a version that isn't actually deployed on-chain yet.
	const deployedVersion = getSafeSingletonDeployment({
		network: chain?.chainId,
		released: true
	})?.version;
	if (deployedVersion) {
		return semverSatisfies(deployedVersion, `<=${recommendedVersion}`) ? deployedVersion : recommendedVersion;
	}
	// For chains not in safe-deployments, trust the CGW's recommended version directly
	return recommendedVersion;
};
export const isNonCriticalUpdate = (version) => {
	return version && semverSatisfies(version, `>= ${MIN_SAFE_VERSION}`);
};
/** Returns the EIP-3770 short name for a given chainId, or undefined if not found. */
export const getEip3770ShortName = (chainId) => {
	try {
		return getEip3770NetworkPrefixFromChainId(BigInt(chainId));
	} catch {
		return undefined;
	}
};
/** Returns the chainId (as a string) for a given EIP-3770 short name, or undefined if not found. */
export const getEip3770ChainId = (shortName) => {
	try {
		return getChainIdFromEip3770NetworkPrefix(shortName).toString();
	} catch {
		return undefined;
	}
};
