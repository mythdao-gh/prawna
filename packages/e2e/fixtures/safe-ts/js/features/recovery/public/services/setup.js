import { OperationType } from "../../../../stubs/@safe-global__types-kit.js";
import { SENTINEL_ADDRESS } from "../../../../@safe-global/utils/utils/constants.js";
import { getModuleInstance, KnownContracts, deployAndSetUpModule } from "../../../../stubs/@gnosis.pm__zodiac.js";
import { Interface } from "../../../../stubs/ethers.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { MAX_RECOVERER_PAGE_SIZE } from "../../services/recovery-state.js";
export async function _getRecoverySetupTransactions({ delay, expiry, recoverers, chainId, safeAddress, provider }) {
	const setupArgs = {
		types: [
			"address",
			"address",
			"address",
			"uint256",
			"uint256"
		],
		values: [
			safeAddress,
			safeAddress,
			safeAddress,
			delay,
			expiry
		]
	};
	const saltNonce = Date.now().toString();
	const { transaction, expectedModuleAddress } = await deployAndSetUpModule(KnownContracts.DELAY, setupArgs, provider, Number(chainId), saltNonce);
	const transactions = [];
	// Deploy Delay Modifier
	const deployDeplayModifier = {
		...transaction,
		value: transaction.value.toString()
	};
	transactions.push(deployDeplayModifier);
	const safeAbi = ["function enableModule(address module)"];
	const safeInterface = new Interface(safeAbi);
	// Enable Delay Modifier on Safe
	const enableDelayModifier = {
		to: safeAddress,
		value: "0",
		data: safeInterface.encodeFunctionData("enableModule", [expectedModuleAddress])
	};
	transactions.push(enableDelayModifier);
	const delayModifierContract = getModuleInstance(KnownContracts.DELAY, expectedModuleAddress, provider);
	// Add recoverers to Delay Modifier
	const enableDelayModifierModules = recoverers.map((recoverer) => {
		return {
			to: expectedModuleAddress,
			data: delayModifierContract.interface.encodeFunctionData("enableModule", [recoverer]),
			value: "0"
		};
	});
	transactions.push(...enableDelayModifierModules);
	return {
		expectedModuleAddress,
		transactions
	};
}
export async function _getEditRecoveryTransactions({ newDelay, newExpiry, newRecoverers, moduleAddress, provider }) {
	const delayModifierContract = getModuleInstance(KnownContracts.DELAY, moduleAddress, provider);
	const [oldExpiry, oldDelay, [recoverers]] = await Promise.all([
		delayModifierContract.txExpiration(),
		delayModifierContract.txCooldown(),
		delayModifierContract.getModulesPaginated(SENTINEL_ADDRESS, MAX_RECOVERER_PAGE_SIZE)
	]);
	// Recovery management transaction data
	const txData = [];
	// Update cooldown
	if (oldDelay !== BigInt(newDelay)) {
		const setTxCooldown = delayModifierContract.interface.encodeFunctionData("setTxCooldown", [newDelay]);
		txData.push(setTxCooldown);
	}
	// Update expiration
	if (oldExpiry !== BigInt(newExpiry)) {
		const setTxExpiration = delayModifierContract.interface.encodeFunctionData("setTxExpiration", [newExpiry]);
		txData.push(setTxExpiration);
	}
	// Cache recoverer changes to determine prevModule
	let _recoverers = [...recoverers];
	// Don't add/remove same owners
	const recoverersToAdd = newRecoverers.filter((newRecoverer) => !_recoverers.some((oldRecoverer) => sameAddress(oldRecoverer, newRecoverer)));
	const recoverersToRemove = _recoverers.filter((oldRecoverer) => !newRecoverers.some((newRecoverer) => sameAddress(newRecoverer, oldRecoverer)));
	for (const recovererToRemove of recoverersToRemove) {
		const prevModule = (() => {
			const recovererIndex = _recoverers.findIndex((recoverer) => sameAddress(recoverer, recovererToRemove));
			return recovererIndex === 0 ? SENTINEL_ADDRESS : _recoverers[recovererIndex - 1];
		})();
		const disableModule = delayModifierContract.interface.encodeFunctionData("disableModule", [prevModule, recovererToRemove]);
		txData.push(disableModule);
		// Remove recoverer from cache
		_recoverers = _recoverers.filter((recoverer) => !sameAddress(recoverer, recovererToRemove));
	}
	for (const recovererToAdd of recoverersToAdd) {
		const enableModule = delayModifierContract.interface.encodeFunctionData("enableModule", [recovererToAdd]);
		txData.push(enableModule);
	}
	return txData.map((data) => ({
		to: moduleAddress,
		value: "0",
		operation: OperationType.Call,
		data
	}));
}
export async function getRecoveryUpsertTransactions({ delay, expiry, recoverer, provider, moduleAddress, chainId, safeAddress }) {
	if (moduleAddress) {
		return _getEditRecoveryTransactions({
			moduleAddress,
			newDelay: delay,
			newExpiry: expiry,
			newRecoverers: [recoverer],
			provider
		});
	}
	const { transactions } = await _getRecoverySetupTransactions({
		delay,
		expiry,
		recoverers: [recoverer],
		chainId,
		safeAddress,
		provider
	});
	return transactions;
}
