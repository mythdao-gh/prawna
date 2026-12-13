import { OperationType } from "../../stubs/@safe-global__types-kit.js";
import semverSatisfies from "../../stubs/semver.js";
import { getReadOnlyFallbackHandlerContract, getReadOnlyGnosisSafeContract } from "../contracts/safeContracts.js";
import { SafeFeature } from "../../stubs/@safe-global__protocol-kit.js";
import { hasSafeFeature } from "../../utils/safe-versions.js";
import { createUpdateMigration } from "../../utils/safe-migrations.js";
import { isMultiSendCalldata } from "../../utils/transaction-calldata.js";
import { decodeMultiSendData } from "../../stubs/@safe-global__protocol-kit.js";
import { Gnosis_safe__factory } from "../../stubs/@safe-global__utils__types.js";
import { sameAddress } from "../../@safe-global/utils/utils/addresses.js";
import { determineMasterCopyVersion } from "../../@safe-global/utils/utils/safe.js";
import { getSafeMigrationDeployments } from "../../stubs/@safe-global__safe-deployments.js";
import { getLatestSafeVersion } from "../../@safe-global/utils/utils/chains.js";
import { assertValidSafeVersion, SAFE_VERSIONS } from "../../@safe-global/utils/services/contracts/utils.js";
const getChangeFallbackHandlerCallData = async (safeContractInstance, chain) => {
	if (!hasSafeFeature(SafeFeature.SAFE_FALLBACK_HANDLER, getLatestSafeVersion(chain))) {
		return "0x";
	}
	const fallbackHandlerAddress = (await getReadOnlyFallbackHandlerContract(getLatestSafeVersion(chain))).getAddress();
	// @ts-ignore
	return safeContractInstance.encode("setFallbackHandler", [fallbackHandlerAddress]);
};
/**
* For 1.3.0 and newer Safes, does a delegate call to a migration contract.
*
* For older Safes, creates two transactions:
* - change the mastercopy address
* - set the fallback handler address
*/
export const createUpdateSafeTxs = async (safe, chain) => {
	assertValidSafeVersion(safe.version);
	// 1.3.0+ Safes are updated using a delegate call to a migration contract.
	// Pre-1.3.0 Safes instead call their own changeMasterCopy, which was removed in 1.3.0.
	if (semverSatisfies(safe.version, ">=1.3.0")) {
		return [createUpdateMigration(chain, safe.version, safe.fallbackHandler?.value, safe.implementation?.value)];
	}
	// For older Safes, we need to create two transactions
	const latestMasterCopyAddress = (await getReadOnlyGnosisSafeContract(chain, getLatestSafeVersion(chain))).getAddress();
	const currentReadOnlySafeContract = await getReadOnlyGnosisSafeContract(chain, safe.version);
	const updatedReadOnlySafeContract = await getReadOnlyGnosisSafeContract(chain, getLatestSafeVersion(chain));
	// @ts-expect-error this was removed in 1.3.0 but we need to support it for older safe versions
	const changeMasterCopyCallData = currentReadOnlySafeContract.encode("changeMasterCopy", [latestMasterCopyAddress]);
	const changeFallbackHandlerCallData = await getChangeFallbackHandlerCallData(updatedReadOnlySafeContract, chain);
	const txs = [{
		to: safe.address.value,
		value: "0",
		data: changeMasterCopyCallData,
		operation: OperationType.Call
	}, {
		to: safe.address.value,
		value: "0",
		data: changeFallbackHandlerCallData,
		operation: OperationType.Call
	}];
	return txs;
};
const SAFE_1_1_1_INTERFACE = Gnosis_safe__factory.createInterface();
export const extractTargetVersionFromUpdateSafeTx = (txData, safe) => {
	if (!txData) {
		return;
	}
	const data = txData.hexData ?? "0x";
	let migrationTxData = {
		to: txData.to.value,
		data,
		value: txData.value ?? "0",
		operation: txData.operation
	};
	if (isMultiSendCalldata(data)) {
		// Decode multisend and check the first call
		const txs = decodeMultiSendData(data);
		if (txs.length === 2) {
			// First tx is the upgrade. Second sets the fallback handler
			migrationTxData = txs[0];
		}
	}
	// Below Safe 1.3.0 the call will be to the Safe itself and call changeMasterCopy
	if (sameAddress(migrationTxData.to, safe.address.value) && migrationTxData.data.startsWith(SAFE_1_1_1_INTERFACE.getFunction("changeMasterCopy").selector)) {
		// Decode call and check which Safe version it is
		const decodedData = SAFE_1_1_1_INTERFACE.decodeFunctionData("changeMasterCopy", migrationTxData.data);
		return determineMasterCopyVersion(decodedData[0], safe.chainId);
	}
	// Otherwise it must be a delegate call to a SafeMigration contract. Match against
	// every deployment variant (canonical / zksync) — chains like zkSync register both,
	// and each Safe migrates via the variant matching its own VM flavour. A version-X
	// SafeMigration always migrates to version X.
	const migrationVersion = SAFE_VERSIONS.find((version) => Object.values(getSafeMigrationDeployments({ version })?.deployments ?? {}).some((variant) => sameAddress(variant?.address, migrationTxData.to)));
	if (migrationTxData.operation === 1 && migrationVersion) {
		return migrationVersion;
	}
};
