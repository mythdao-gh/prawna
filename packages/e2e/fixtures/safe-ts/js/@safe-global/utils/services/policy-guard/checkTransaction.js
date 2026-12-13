import { Interface, ZeroAddress } from "../../../../stubs/ethers.js";
import { sameAddress } from "../../utils/addresses.js";
import { POLICY_ERRORS_ABI, POLICY_GUARD_ABI } from "./policyGuardAbi.js";
const guardIface = new Interface([...POLICY_GUARD_ABI, ...POLICY_ERRORS_ABI]);
/** Calldata for the guard's checkTransaction; gas fields not yet set default to zero, as the guard requires. */
export const encodeGuardCheck = (tx) => guardIface.encodeFunctionData("checkTransaction", [
	tx.to,
	tx.value,
	tx.data || "0x",
	tx.operation,
	tx.safeTxGas ?? 0n,
	tx.baseGas ?? 0n,
	tx.gasPrice ?? 0n,
	tx.gasToken ?? ZeroAddress,
	tx.refundReceiver ?? ZeroAddress,
	"0x",
	ZeroAddress
]);
const parseError = (data) => {
	if (!data || data === "0x") return null;
	try {
		return guardIface.parseError(data);
	} catch {
		return null;
	}
};
const UNSUPPORTED_ERRORS = [
	"NonZeroGasPrice",
	"NonZeroSafeTxGas",
	"GuardTargetDenied",
	"ModuleConfigurationDenied"
];
export const decodeGuardCheckFailure = (revertData) => {
	const parsed = parseError(revertData);
	if (!parsed) return { status: "unknown" };
	if (parsed.name === "PolicyReverted") {
		const policy = parsed.args[0];
		const reason = parsed.args[1];
		const inner = parseError(reason);
		// A recursing policy (MultiSendPolicy) forwards the verdict on the inner call, which is the useful one.
		if (inner?.name === "AccessDenied" || inner?.name === "PolicyReverted") {
			return decodeGuardCheckFailure(reason);
		}
		return {
			status: "denied",
			policy,
			reason: inner?.name
		};
	}
	if (parsed.name === "AccessDenied") {
		const policy = parsed.args[0];
		return sameAddress(policy, ZeroAddress) ? { status: "no-policy" } : {
			status: "denied",
			policy
		};
	}
	if (UNSUPPORTED_ERRORS.includes(parsed.name)) return {
		status: "unsupported",
		reason: parsed.name
	};
	return { status: "unknown" };
};
