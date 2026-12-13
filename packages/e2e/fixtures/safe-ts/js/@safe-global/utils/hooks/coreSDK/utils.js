import { sameAddress } from "../../utils/addresses.js";
export const isInDeployments = (address, deployments) => {
	if (Array.isArray(deployments)) {
		return deployments.some((deployment) => sameAddress(deployment, address));
	}
	return sameAddress(address, deployments);
};
