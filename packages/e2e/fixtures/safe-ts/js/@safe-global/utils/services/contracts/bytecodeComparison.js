import { getSafeL2SingletonDeployments, getSafeSingletonDeployments } from "../../../../stubs/@safe-global__safe-deployments.js";
import { keccak256 } from "../../../../stubs/ethers.js";
import semverSatisfies from "../../../../stubs/semver.js";
import { SAFE_VERSIONS, isLegacyVersion } from "./utils.js";
const migratableSourceVersions = (recommendedVersion) => SAFE_VERSIONS.filter((version) => !isLegacyVersion(version) && semverSatisfies(version, `<=${recommendedVersion}`));
export const isSupportedMigrationVersion = (version, recommendedVersion) => {
	const [baseVersion] = version.split("+");
	return !isLegacyVersion(baseVersion) && semverSatisfies(baseVersion, `<=${recommendedVersion}`);
};
export const compareWithOfficialSingletons = async (implementationBytecode, recommendedVersion) => {
	const bytecodeHash = keccak256(implementationBytecode);
	for (const version of migratableSourceVersions(recommendedVersion)) {
		const deployments = [getSafeSingletonDeployments({ version }), getSafeL2SingletonDeployments({ version })];
		for (const deployment of deployments) {
			if (!deployment) {
				continue;
			}
			const variants = Object.values(deployment.deployments);
			if (variants.some((variant) => variant.codeHash === bytecodeHash)) {
				return {
					isMatch: true,
					matchedVersion: version
				};
			}
		}
	}
	return { isMatch: false };
};
