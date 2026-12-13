import { AbiCoder, Interface, keccak256 } from "../../../../stubs/ethers.js";
import { OperationType } from "../../../../stubs/@safe-global__types-kit.js";
import { ZERO_ADDRESS } from "../../../../@safe-global/utils/utils/constants.js";
import { Safe__factory } from "../../../../stubs/@safe-global__utils__types.js";
import { POLICY_CONFIGURATION_TUPLE, POLICY_GUARD_CONFIGURATION_ABI } from "../../../../@safe-global/utils/services/policy-guard/policyGuardAbi.js";
import { isPolicyGuardOnChain } from "./policyEngineDeployments.js";
const policyGuardInterface = new Interface(POLICY_GUARD_CONFIGURATION_ABI);
const safeInterface = Safe__factory.createInterface();
const SAFE_SETUP_METHODS = [
	"setGuard",
	"setModuleGuard",
	"setFallbackHandler"
];
export const describeSetupCall = ({ data }) => {
	const selector = data.slice(0, 10);
	const guardFunction = policyGuardInterface.getFunction(selector);
	if (guardFunction) return {
		method: guardFunction.name,
		target: "guard"
	};
	let safeCall;
	try {
		safeCall = safeInterface.parseTransaction({ data });
	} catch {
		return undefined;
	}
	if (!safeCall || !SAFE_SETUP_METHODS.includes(safeCall.name)) return undefined;
	return {
		method: safeCall.name,
		target: "safe",
		param: {
			name: safeCall.fragment.inputs[0].name,
			value: String(safeCall.args[0])
		}
	};
};
export const createSetGuardTx = (safeAddress, guardAddress) => ({
	to: safeAddress,
	value: "0",
	data: safeInterface.encodeFunctionData("setGuard", [guardAddress])
});
export const createSetModuleGuardTx = (safeAddress, guardAddress) => ({
	to: safeAddress,
	value: "0",
	data: safeInterface.encodeFunctionData("setModuleGuard", [guardAddress])
});
export const createSetFallbackHandlerTx = (safeAddress, handler) => ({
	to: safeAddress,
	value: "0",
	data: safeInterface.encodeFunctionData("setFallbackHandler", [handler])
});
/**
* Takes the guard off both slots and sets the fallback handler back, once an applied removal lets the three setters and
* their batch through. Applies the removal's second root last, while the guard still checks the batch.
*/
export const createRemoveGuardTxs = ({ safeAddress, guardAddress, fallbackHandler, cleanupConfigurations }) => [
	createSetGuardTx(safeAddress, ZERO_ADDRESS),
	createSetModuleGuardTx(safeAddress, ZERO_ADDRESS),
	createSetFallbackHandlerTx(safeAddress, fallbackHandler),
	...cleanupConfigurations ? [createApplyConfigurationTx(guardAddress, cleanupConfigurations)] : []
];
// configureImmediately reverts once our guard is in either slot, so it must run before both setters
export const createFirstSetupTxs = ({ safeAddress, guardAddress, configurations, fallbackHandler }) => [
	{
		to: guardAddress,
		value: "0",
		data: policyGuardInterface.encodeFunctionData("configureImmediately", [configurations])
	},
	createSetGuardTx(safeAddress, guardAddress),
	createSetModuleGuardTx(safeAddress, guardAddress),
	...fallbackHandler ? [createSetFallbackHandlerTx(safeAddress, fallbackHandler)] : []
];
export const createRequestConfigurationTx = (guardAddress, configureRoot) => ({
	to: guardAddress,
	value: "0",
	data: policyGuardInterface.encodeFunctionData("requestConfiguration", [configureRoot])
});
/** Withdraws a request that is still on chain, so the same configurations can be requested again. */
export const createInvalidateRootTx = (guardAddress, configureRoot) => ({
	to: guardAddress,
	value: "0",
	data: policyGuardInterface.encodeFunctionData("invalidateRoot", [configureRoot])
});
/** Requests each root, after withdrawing those the guard already holds: it rejects a root it holds already. */
export const createRequestConfigurationTxs = (guardAddress, roots, heldRoots = []) => [...roots.filter((root) => heldRoots.some((held) => held.toLowerCase() === root.toLowerCase())).map((root) => createInvalidateRootTx(guardAddress, root)), ...roots.map((root) => createRequestConfigurationTx(guardAddress, root))];
export const createApplyConfigurationTx = (guardAddress, configurations) => ({
	to: guardAddress,
	value: "0",
	data: policyGuardInterface.encodeFunctionData("applyConfiguration", [configurations])
});
export const getConfigurationRoot = (configurations) => keccak256(AbiCoder.defaultAbiCoder().encode([`${POLICY_CONFIGURATION_TUPLE}[]`], [configurations]));
const toPolicyConfiguration = (configuration) => {
	const { target, selector, operation, policy, data } = configuration.toObject();
	return {
		target,
		selector,
		operation: Number(operation) === 1 ? 1 : 0,
		policy,
		data
	};
};
/**
* The configurations a guard call sets, read from its calldata. A request carries only their root, so it returns
* `requested` only when that hashes to the root.
*/
export const getCallConfigurations = ({ data }, requested) => {
	const fragment = policyGuardInterface.getFunction(data.slice(0, 10));
	if (!fragment) return undefined;
	let decoded;
	try {
		decoded = policyGuardInterface.decodeFunctionData(fragment, data);
	} catch {
		return undefined;
	}
	const [arg] = decoded;
	if (fragment.name === "invalidateRoot") return undefined;
	if (fragment.name !== "requestConfiguration") return Array.from(arg, toPolicyConfiguration);
	return requested && getConfigurationRoot(requested) === String(arg).toLowerCase() ? requested : undefined;
};
/** The root a `requestConfiguration` call commits to, lower-cased; undefined for any other call. */
export const getRequestedRoot = ({ data }) => {
	if (policyGuardInterface.getFunction(data.slice(0, 10))?.name !== "requestConfiguration") return undefined;
	try {
		const [root] = policyGuardInterface.decodeFunctionData("requestConfiguration", data);
		return String(root).toLowerCase();
	} catch {
		return undefined;
	}
};
/**
* Whether a configuration from CGW hashes to none of the roots that the calls request from our guard, so its rules are
* not the ones a signer approves.
*/
export const isRequestedRootMismatch = (chainId, calls, configurations) => {
	const roots = calls.flatMap((call) => {
		const isGuardCall = (call.operation ?? OperationType.Call) === OperationType.Call && isPolicyGuardOnChain(chainId, call.to);
		const root = isGuardCall ? getRequestedRoot(call) : undefined;
		return root ? [root] : [];
	});
	return configurations.some((configuration) => !roots.includes(getConfigurationRoot(configuration)));
};
