export const isReplayedSafeProps = (props) => "safeAccountConfig" in props && "masterCopy" in props && "factoryAddress" in props && "saltNonce" in props;
export const isPredictedSafeProps = (props) => "safeAccountConfig" in props && !("masterCopy" in props);
/**
* Extract safe setup from undeployed safe props.
* This is a pure function with no heavy dependencies.
*/
export const extractCounterfactualSafeSetup = (undeployedSafe, chainId) => {
	if (!undeployedSafe || !chainId || !undeployedSafe.props.safeAccountConfig) {
		return undefined;
	}
	const { owners, threshold, fallbackHandler } = undeployedSafe.props.safeAccountConfig;
	const { safeVersion, saltNonce } = isPredictedSafeProps(undeployedSafe.props) ? undeployedSafe.props.safeDeploymentConfig ?? {} : undeployedSafe.props;
	return {
		owners,
		threshold: Number(threshold),
		fallbackHandler,
		safeVersion,
		saltNonce
	};
};
