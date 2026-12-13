import { isEIP712TypedData } from "../../../../utils/safe-messages.js";
import { normalizeTypedData } from "../../../../utils/web3.js";
import { generateTypedData } from "../../../../../../stubs/@safe-global__protocol-kit.js";
import { SecuritySeverity } from "../types.js";
import { BLOCKAID_API, BLOCKAID_CLIENT_ID } from "../../../../config/constants.js";
import { numberToHex } from "../../../../../../stubs/@safe-global__web__src.js";
/** @see https://docs.blockaid.io/docs/supported-chains */
const blockaidSeverityMap = {
	Malicious: SecuritySeverity.HIGH,
	Warning: SecuritySeverity.MEDIUM,
	Benign: SecuritySeverity.NONE,
	Info: SecuritySeverity.NONE
};
// Safe Smart Account Storage Slot for Guard
const GUARD_STORAGE_POSITION = "0x4a204f620c8c5ccdca3fd54d003badd85ba500436a431f0cbda4f558c93c34c8";
export class BlockaidModule {
	static prepareMessage(request) {
		const { data, safeAddress, chainId } = request;
		if (isEIP712TypedData(data)) {
			const normalizedMsg = normalizeTypedData(data);
			return JSON.stringify(normalizedMsg);
		} else {
			return JSON.stringify(generateTypedData({
				safeAddress,
				safeVersion: "1.3.0",
				chainId: BigInt(chainId),
				data: {
					...data.data,
					safeTxGas: data.data.safeTxGas,
					baseGas: data.data.baseGas,
					gasPrice: data.data.gasPrice
				}
			}));
		}
	}
	async scanTransaction(request) {
		if (!BLOCKAID_CLIENT_ID) {
			throw new Error("Security check CLIENT_ID not configured");
		}
		const { chainId, safeAddress, walletAddress } = request;
		const message = BlockaidModule.prepareMessage(request);
		// Parse origin if it's a JSON string containing url and name
		let domain;
		if (request.origin) {
			try {
				const parsed = JSON.parse(request.origin);
				// Only use parsed.url if it's a non-empty string
				if (typeof parsed.url === "string" && parsed.url.length > 0) {
					domain = parsed.url;
				}
			} catch {
				// Not JSON - use the original string as-is
				domain = request.origin;
			}
		}
		const payload = {
			chain: numberToHex(chainId),
			account_address: walletAddress,
			data: {
				method: "eth_signTypedData_v4",
				params: [safeAddress, message]
			},
			options: ["simulation", "validation"],
			metadata: domain ? { domain } : { non_dapp: true },
			state_override: { [safeAddress]: { stateDiff: { 
			// Set the Guard storage slot to zero address to disable guard
[GUARD_STORAGE_POSITION]: "0x0000000000000000000000000000000000000000000000000000000000000000" } } }
		};
		const res = await fetch(`${BLOCKAID_API}/v0/evm/json-rpc/scan`, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				accept: "application/json",
				"X-CLIENT-ID": BLOCKAID_CLIENT_ID
			},
			body: JSON.stringify(payload)
		});
		if (!res.ok) {
			throw new Error("Blockaid scan failed", await res.json());
		}
		const result = await res.json();
		const issues = (result.validation?.features ?? []).filter((feature) => feature.type === "Malicious" || feature.type === "Warning").map((feature) => ({
			severity: blockaidSeverityMap[feature.type],
			description: feature.description
		}));
		const simulation = result.simulation;
		let balanceChange = [];
		let contractManagement = [];
		let error = undefined;
		if (simulation?.status === "Success") {
			balanceChange = simulation.assets_diffs[safeAddress];
			contractManagement = simulation.contract_management?.[safeAddress] || [];
		} else if (simulation?.status === "Error") {
			error = new Error(simulation.error);
		}
		// Sometimes the validation is missing
		if (result.validation === undefined) {
			error = new Error("Validation result missing");
		}
		return {
			severity: result.validation?.result_type ? blockaidSeverityMap[result.validation.result_type] : SecuritySeverity.NONE,
			payload: {
				description: result.validation?.description,
				classification: result.validation?.classification,
				reason: result.validation?.reason,
				issues,
				balanceChange,
				contractManagement,
				error
			}
		};
	}
}
