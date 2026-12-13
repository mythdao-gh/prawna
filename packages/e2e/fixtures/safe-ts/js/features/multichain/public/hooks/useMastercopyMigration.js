import { useMemo } from "../../../../stubs/react.js";
import { getMastercopyAction, isValidMasterCopy } from "../../../../@safe-global/utils/services/contracts/safeContracts.js";
import { getLatestSafeVersion, isNonCriticalUpdate } from "../../../../@safe-global/utils/utils/chains.js";
import { isValidSafeVersion } from "../../../../@safe-global/utils/services/contracts/utils.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import useSafeInfo from "../../../../hooks/useSafeInfo.js";
import { useCurrentChain } from "../../../../hooks/useChains.js";
import { useMasterCopies } from "../../../../hooks/useMasterCopies.js";
import { MasterCopyDeployer } from "../../../../services/contracts/masterCopies.js";
import { useBytecodeComparison } from "../../../../hooks/useBytecodeComparison.js";
/**
* Combines every fact the mastercopy surfaces need in one place so no surface
* re-derives them from the raw `safe` object. `action` reflects availability only;
* `isCritical`/`isOfficialDeployer`/`isSupportedVersion` let each consumer keep its
* own nag policy.
*/
export const useMastercopyMigration = () => {
	const { safe } = useSafeInfo();
	const [masterCopies] = useMasterCopies();
	const currentChain = useCurrentChain();
	const bytecodeComparison = useBytecodeComparison();
	const safeMasterCopy = useMemo(() => masterCopies?.find((mc) => sameAddress(mc.address, safe.implementation?.value)), [masterCopies, safe.implementation?.value]);
	return useMemo(() => {
		const latestVersion = getLatestSafeVersion(currentChain);
		return {
			state: safe.implementationVersionState,
			action: getMastercopyAction(safe, {
				bytecodeResult: bytecodeComparison.result,
				recommendedVersion: latestVersion
			}),
			isCritical: !isNonCriticalUpdate(safe.version),
			isOfficialDeployer: safeMasterCopy?.deployer === MasterCopyDeployer.GNOSIS,
			isSupportedVersion: isValidSafeVersion(safe.version),
			latestVersion,
			changelogUrl: safeMasterCopy?.deployerRepoUrl,
			// A valid mastercopy never triggers a bytecode comparison, so it can never be "loading".
			isBytecodeLoading: !isValidMasterCopy(safe.implementationVersionState) && bytecodeComparison.isLoading
		};
	}, [
		safe,
		safeMasterCopy,
		currentChain,
		bytecodeComparison.result,
		bytecodeComparison.isLoading
	]);
};
