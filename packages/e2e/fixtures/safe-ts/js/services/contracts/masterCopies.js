import { Errors, logError } from "../exceptions/index.js";
export let MasterCopyDeployer = /* @__PURE__ */ function(MasterCopyDeployer) {
	MasterCopyDeployer["GNOSIS"] = "Gnosis";
	MasterCopyDeployer["CIRCLES"] = "Circles";
	return MasterCopyDeployer;
}({});
const extractMasterCopyInfo = (mc) => {
	const isCircles = mc.version.toLowerCase().includes(MasterCopyDeployer.CIRCLES.toLowerCase());
	const dashIndex = mc.version.indexOf("-");
	return {
		address: mc.address,
		version: !isCircles ? mc.version : mc.version.substring(0, dashIndex),
		deployer: !isCircles ? MasterCopyDeployer.GNOSIS : MasterCopyDeployer.CIRCLES,
		deployerRepoUrl: !isCircles ? "https://github.com/gnosis/safe-contracts/releases" : "https://github.com/CirclesUBI/safe-contracts/releases"
	};
};
/** `undefined` when CGW returned a payload we cannot interpret. */
export const transformMasterCopies = (masterCopies) => {
	try {
		return masterCopies.map(extractMasterCopyInfo);
	} catch (e) {
		logError(Errors._619, e);
		return undefined;
	}
};
