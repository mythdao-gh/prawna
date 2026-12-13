import { ExecutionMethod } from "../../../../tx/ExecutionMethodSelector.js";
import { PayMethod } from "../../../../../@safe-global/utils/features/counterfactual/types.js";
import { AppRoutes } from "../../../../../config/routes.js";
/**
* Returns the pluralized network label based on the number of networks.
*/
export function getNetworkLabel(networkCount) {
	return networkCount > 1 ? "Networks" : "Network";
}
/**
* Returns the threshold display string, e.g. "2 out of 3 signers".
*/
export function getThresholdLabel(threshold, ownerCount) {
	const noun = ownerCount > 1 ? "signers" : "signer";
	return `${threshold} out of ${ownerCount} ${noun}`;
}
/**
* Resolves the pay method that is actually used for creation.
* With counterfactual enabled, multichain creations are always counterfactual
* (PayLater) — paying upfront on every network at once isn't offered. For
* single-chain (or when counterfactual is disabled), PayLater requires an
* authenticated session, otherwise it falls back to PayNow.
*/
export function getEffectivePayMethod(isMultiChainDeployment, isUserAuthenticated, payMethod, isCounterfactualEnabled) {
	if (isMultiChainDeployment && isCounterfactualEnabled) {
		return PayMethod.PayLater;
	}
	return !isUserAuthenticated && payMethod === PayMethod.PayLater ? PayMethod.PayNow : payMethod;
}
/**
* Determines whether the deployment type label is "Counterfactual" or "Direct".
*/
export function getDeploymentType(isCounterfactualEnabled, payMethod) {
	return isCounterfactualEnabled && payMethod === PayMethod.PayLater ? "Counterfactual" : "Direct";
}
/**
* Returns the payment method analytics label.
*/
export function getPaymentMethodLabel(isCounterfactualEnabled, payMethod, willRelay) {
	if (isCounterfactualEnabled && payMethod === PayMethod.PayLater) {
		return "Pay-later";
	}
	return willRelay ? "Sponsored" : "Self-paid";
}
/**
* Determines whether the network warning banner should be shown on the review step.
*/
export function shouldShowNetworkWarning(isWrongChain, payMethod, willRelay, isMultiChainDeployment, isCounterfactualEnabled) {
	const paynowCondition = isWrongChain && payMethod === PayMethod.PayNow && !willRelay && !isMultiChainDeployment;
	const nonCounterfactualCondition = isWrongChain && !isCounterfactualEnabled && !isMultiChainDeployment;
	return paynowCondition || nonCounterfactualCondition;
}
/**
* Builds EIP-1559 or legacy transaction options depending on chain support.
*/
export function buildTransactionOptions(isEIP1559, maxFeePerGas, maxPriorityFeePerGas, gasLimit) {
	if (isEIP1559) {
		return {
			maxFeePerGas: maxFeePerGas?.toString(),
			maxPriorityFeePerGas: maxPriorityFeePerGas?.toString(),
			gasLimit: gasLimit?.toString()
		};
	}
	return {
		gasPrice: maxFeePerGas?.toString(),
		gasLimit: gasLimit?.toString()
	};
}
/**
* Determines whether the relay execution method will be used.
*/
export function getWillRelay(canRelay, executionMethod) {
	return canRelay && executionMethod === ExecutionMethod.RELAY;
}
export function getNewSafeHomeUrl(shortName, safeAddress, spaceId) {
	const query = new URLSearchParams({ safe: `${shortName}:${safeAddress}` });
	if (spaceId) query.set("spaceId", spaceId);
	return `${AppRoutes.home}?${query}`;
}
