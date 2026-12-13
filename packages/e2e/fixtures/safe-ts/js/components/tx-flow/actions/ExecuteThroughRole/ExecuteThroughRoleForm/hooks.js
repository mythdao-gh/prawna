import useAsync from "../../../../../@safe-global/utils/hooks/useAsync.js";
import useSafeInfo from "../../../../../hooks/useSafeInfo.js";
import { useWeb3ReadOnly } from "../../../../../hooks/wallets/web3ReadOnly.js";
import { getRpcErrorContext } from "../../../../../hooks/wallets/rpcEndpointInfo.js";
import { Errors, logError } from "../../../../../services/exceptions/index.js";
import { getModuleTransactionId } from "../../../../../services/transactions/index.js";
import { isExpectedEstimationError } from "../../../../../utils/transaction-errors.js";
import { backOff } from "../../../../../stubs/exponential-backoff.js";
import { useMemo } from "../../../../../stubs/react.js";
import { chains, fetchRolesMod, Clearance, ExecutionOptions, Status } from "../../../../../stubs/zodiac-roles-deployments.js";
import { OperationType } from "../../../../../stubs/@safe-global__types-kit.js";
import { KnownContracts, getModuleInstance } from "../../../../../stubs/@gnosis.pm__zodiac.js";
import useWallet from "../../../../../hooks/wallets/useWallet.js";
import { useHasFeature } from "../../../../../hooks/useChains.js";
import { encodeMultiSendData } from "../../../../../stubs/@safe-global__protocol-kit.js";
import { Multi_send__factory } from "../../../../../stubs/@safe-global__utils__types.js";
import { decodeMultiSendData } from "../../../../../stubs/@safe-global__protocol-kit.js";
import { FEATURES } from "../../../../../@safe-global/utils/utils/chains.js";
const ROLES_V2_SUPPORTED_CHAINS = Object.keys(chains);
const multiSendInterface = Multi_send__factory.createInterface();
/**
* Turns a Safe Transaction into a set of meta transactions, unbundling multisend calls
*/
export const useMetaTransactions = (safeTx) => {
	const safeTxData = safeTx?.data;
	return useMemo(() => {
		if (!safeTxData) return [];
		const metaTx = {
			to: safeTxData.to,
			value: safeTxData.value,
			data: safeTxData.data,
			operation: safeTxData.operation
		};
		if (metaTx.operation === OperationType.DelegateCall) {
			// try decoding as multisend
			try {
				const baseTransactions = decodeMultiSendData(metaTx.data);
				if (baseTransactions.length > 0) {
					return baseTransactions.map((tx) => ({
						...tx,
						operation: OperationType.Call
					}));
				}
			} catch (e) {}
		}
		return [metaTx];
	}, [safeTxData]);
};
/**
* Returns all Zodiac Roles Modifiers v2 instances that are enabled and correctly configured on this Safe
*/
export const useRolesMods = () => {
	const { safe } = useSafeInfo();
	const isFeatureEnabled = useHasFeature(FEATURES.ZODIAC_ROLES);
	const [data] = useAsync(async () => {
		if (!ROLES_V2_SUPPORTED_CHAINS.includes(safe.chainId) || !isFeatureEnabled) return [];
		const safeModules = safe.modules || [];
		const rolesMods = await Promise.all(safeModules.map((address) => fetchRolesMod({
			address: address.value,
			chainId: parseInt(safe.chainId)
		})));
		return rolesMods.filter((mod) => mod !== null && mod.target === safe.address.value.toLowerCase() && mod.avatar === safe.address.value.toLowerCase() && mod.roles.length > 0);
	}, [safe, isFeatureEnabled]);
	return data;
};
const KNOWN_MULTISEND_ADDRESSES = [
	"0x38869bf66a61cf6bdb996a6ae40d5853fd43b526",
	"0xa238cbeb142c10ef7ad8442c6d1f9e89e07e7761",
	"0x998739bfdaadde7c933b942a68053933098f9eda",
	"0x8d29be29923b68abfdd21e541b9374737b49cdad"
];
const KNOWN_MULTISEND_CALL_ONLY_ADDRESSES = [
	"0x9641d764fc13c8b624c04430c7356c1c7c8102e2",
	"0x40a2accbd92bca938b02010e17a5b8929b49130d",
	"0xa1dabef33b3b82c7814b6d82a79e50f4ac44102b"
];
/**
* Returns a list of roles mod address + role key assigned to the connected wallet.
* For each role, checks if the role allows the given meta transaction and returns the status.
*/
export const useRoles = (safeTx) => {
	const metaTransactions = useMetaTransactions(safeTx);
	const rolesMods = useRolesMods();
	const wallet = useWallet();
	const walletAddress = wallet?.address.toLowerCase();
	// find all roles assigned to the connected wallet, statically check if they allow the given meta transaction
	const potentialRoles = useMemo(() => {
		const result = [];
		if (metaTransactions.length === 0) return result;
		if (walletAddress && rolesMods) {
			for (const rolesMod of rolesMods) {
				const multiSend = rolesMod.multiSendAddresses.find((addr) => KNOWN_MULTISEND_ADDRESSES.includes(addr));
				const multiSendCallOnly = rolesMod.multiSendAddresses.find((addr) => KNOWN_MULTISEND_CALL_ONLY_ADDRESSES.includes(addr));
				for (const role of rolesMod.roles) {
					if (role.members.includes(walletAddress)) {
						const statuses = metaTransactions.map((metaTx) => checkPermissions(role, metaTx));
						result.push({
							modAddress: rolesMod.address,
							roleKey: role.key,
							multiSend: metaTransactions.some((metaTx) => metaTx.operation === OperationType.DelegateCall) ? multiSend : multiSendCallOnly,
							status: statuses.find((status) => status !== Status.Ok && status !== null) || statuses.find((status) => status !== Status.Ok) || Status.Ok
						});
					}
				}
			}
		}
		return result;
	}, [
		rolesMods,
		walletAddress,
		metaTransactions
	]);
	const web3ReadOnly = useWeb3ReadOnly();
	// if the static check is inconclusive (status: null), evaluate the condition through a test call
	const [dynamicallyCheckedPotentialRoles] = useAsync(() => Promise.all(potentialRoles.map(async (role) => {
		if (role.status === null && walletAddress && web3ReadOnly) {
			role.status = await checkCondition(role, metaTransactions, walletAddress, web3ReadOnly);
		}
		return role;
	})), [
		potentialRoles,
		metaTransactions,
		walletAddress,
		web3ReadOnly
	]);
	// Return the statically checked roles while the dynamic checks are still pending
	return dynamicallyCheckedPotentialRoles || potentialRoles;
};
export const findAllowingRole = (roles) => roles.find((role) => role.status === Status.Ok);
export const findMostLikelyRole = (roles) => findAllowingRole(roles) || roles.find((role) => role.status !== Status.TargetAddressNotAllowed && role.status !== Status.FunctionNotAllowed) || roles.find((role) => role.status !== Status.TargetAddressNotAllowed) || roles[0];
/**
* Returns the status of the permission check, `null` if it depends on the condition evaluation.
*/
const checkPermissions = (role, metaTx) => {
	const target = role.targets.find((t) => t.address === metaTx.to.toLowerCase());
	if (!target) return Status.TargetAddressNotAllowed;
	if (target.clearance === Clearance.Target) {
		// all calls to the target are allowed
		return checkExecutionOptions(target.executionOptions, metaTx);
	}
	if (target.clearance === Clearance.Function) {
		// check if the function is allowed
		const selector = metaTx.data.slice(0, 10);
		const func = target.functions.find((f) => f.selector === selector);
		if (func) {
			const execOptionsStatus = checkExecutionOptions(func.executionOptions, metaTx);
			if (execOptionsStatus !== Status.Ok) return execOptionsStatus;
			return func.wildcarded ? Status.Ok : null;
		}
	}
	return Status.FunctionNotAllowed;
};
const checkExecutionOptions = (execOptions, metaTx) => {
	const isSend = BigInt(metaTx.value || "0") > 0n;
	const isDelegateCall = metaTx.operation === OperationType.DelegateCall;
	if (isSend && execOptions !== ExecutionOptions.Send && execOptions !== ExecutionOptions.Both) {
		return Status.SendNotAllowed;
	}
	if (isDelegateCall && execOptions !== ExecutionOptions.DelegateCall && execOptions !== ExecutionOptions.Both) {
		return Status.DelegateCallNotAllowed;
	}
	return Status.Ok;
};
export const useExecuteThroughRole = ({ role, metaTransactions }) => {
	const web3ReadOnly = useWeb3ReadOnly();
	const wallet = useWallet();
	const walletAddress = wallet?.address.toLowerCase();
	return useMemo(() => role && walletAddress && web3ReadOnly ? encodeExecuteThroughRole(role, metaTransactions, walletAddress, web3ReadOnly) : undefined, [
		role,
		metaTransactions,
		walletAddress,
		web3ReadOnly
	]);
};
const encodeMetaTransactions = (role, metaTransactions) => {
	if (metaTransactions.length === 0) {
		throw new Error("No meta transactions to encode");
	}
	if (metaTransactions.length === 1) {
		return metaTransactions[0];
	} else {
		const to = role.multiSend || KNOWN_MULTISEND_ADDRESSES[0];
		return {
			to,
			value: "0",
			data: multiSendInterface.encodeFunctionData("multiSend", [encodeMultiSendData(metaTransactions)]),
			operation: OperationType.DelegateCall
		};
	}
};
const encodeExecuteThroughRole = (role, metaTransactions, from, provider) => {
	const combinedMetaTx = encodeMetaTransactions(role, metaTransactions);
	const rolesModifier = getModuleInstance(KnownContracts.ROLES_V2, role.modAddress, provider);
	const data = rolesModifier.interface.encodeFunctionData("execTransactionWithRole", [
		combinedMetaTx.to,
		BigInt(combinedMetaTx.value),
		combinedMetaTx.data,
		combinedMetaTx.operation || 0,
		role.roleKey,
		true
	]);
	return {
		to: role.modAddress,
		data,
		value: "0",
		from
	};
};
const checkCondition = async (role, metaTransactions, from, provider) => {
	const combinedMetaTx = encodeMetaTransactions(role, metaTransactions);
	const rolesModifier = getModuleInstance(KnownContracts.ROLES_V2, role.modAddress, provider);
	try {
		await rolesModifier.execTransactionWithRole.estimateGas(combinedMetaTx.to, BigInt(combinedMetaTx.value), combinedMetaTx.data, combinedMetaTx.operation || 0, role.roleKey, false, { from });
		return Status.Ok;
	} catch (e) {
		const error = rolesModifier.interface.getError(e.data.slice(0, 10));
		if (error === null || error.name !== "ConditionViolation") {
			console.error("Unexpected error in condition check", error, e.data, e);
			return null;
		}
		// status is a BigInt, convert it to enum
		const { status } = rolesModifier.interface.decodeErrorResult(error, e.data);
		return Number(status);
	}
};
export const useGasLimit = (tx) => {
	const web3ReadOnly = useWeb3ReadOnly();
	const [gasLimit, gasLimitError, gasLimitLoading] = useAsync(async () => {
		if (!web3ReadOnly || !tx) return;
		try {
			return await web3ReadOnly.estimateGas(tx);
		} catch (e) {
			// A revert or a throttle is the estimate's expected answer, not a fault.
			if (!isExpectedEstimationError(e)) logError(Errors._612, e, getRpcErrorContext(web3ReadOnly));
			throw e;
		}
	}, [web3ReadOnly, tx]);
	return {
		gasLimit,
		gasLimitError,
		gasLimitLoading
	};
};
export const pollModuleTransactionId = async (chainId, safeAddress, txHash) => {
	// exponential delay between attempts for around 4 min
	return backOff(() => getModuleTransactionId(chainId, safeAddress, txHash), {
		startingDelay: 750,
		maxDelay: 2e4,
		numOfAttempts: 19,
		retry: (e) => {
			console.info("waiting for transaction-service to index the module transaction", e);
			return true;
		}
	});
};
