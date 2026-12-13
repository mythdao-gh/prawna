import { toAllowlists } from "./mapAllowlists.js";
import { toPolicyToken } from "./toPolicyToken.js";
const toAllowance = (allowance) => {
	const remaining = BigInt(allowance.amount) - BigInt(allowance.spent);
	return {
		token: toPolicyToken(allowance.tokenAddress, allowance.tokenMetadata),
		amount: allowance.amount,
		spent: allowance.spent,
		remaining: (remaining > 0n ? remaining : 0n).toString(),
		resetPeriodMinutes: allowance.resetPeriodMinutes,
		resetsAtMinute: allowance.resetsAtMinute,
		createdAt: allowance.createdAt
	};
};
const isSpendingLimitData = (data) => "spenders" in data;
const isProposerData = (data) => "proposers" in data;
/** Deleting the last allowance leaves the module enabled, so a revoked policy keeps coming back empty. */
const hasNoAllowances = (data) => data.spenders.every((spender) => spender.allowances.length === 0);
const toSpendingLimit = (dto) => {
	if (dto.enforcement.via !== "module" || !isSpendingLimitData(dto.data)) return null;
	if (hasNoAllowances(dto.data)) return null;
	return {
		id: `spending-limit:${dto.safe.chainId}:${dto.safe.address}:${dto.data.module}`,
		type: "spending-limit",
		safe: dto.safe,
		enforcement: dto.enforcement,
		enabled: dto.enabled,
		data: { spenders: dto.data.spenders.map((spender) => ({
			spender: spender.spender,
			isActive: spender.isActive,
			allowances: spender.allowances.map(toAllowance)
		})) }
	};
};
/** The drawer describes one proposer, so each proposer on a Safe gets its own row. */
const toProposers = (dto) => {
	if (dto.enforcement.via !== "offchain" || !isProposerData(dto.data)) return [];
	const { enforcement } = dto;
	return dto.data.proposers.map((proposer) => ({
		id: `proposer:${dto.safe.chainId}:${dto.safe.address}:${proposer.proposer}`,
		type: "proposer",
		safe: dto.safe,
		enforcement,
		enabled: dto.enabled,
		data: { proposers: [proposer] }
	}));
};
const toPolicies = (dto) => {
	switch (dto.type) {
		case "spending-limit": {
			const policy = toSpendingLimit(dto);
			return policy ? [{
				...policy,
				status: "active"
			}] : [];
		}
		case "proposer": return toProposers(dto).map((policy) => ({
			...policy,
			status: "active"
		}));
		default: return [];
	}
};
/**
* Turns the gateway's active policies into the shapes the Policies table renders.
*
* @param dtos - Active policies as the gateway returns them; a token without metadata falls back to base units.
* @param resolveNativeToken - The chain's native coin; without it, an allowlist leaves out its ETH entry.
* @returns One entry per policy the page can render. Left out: a policy of a type the page does not
*   render, one whose data has another type's shape, and a spending limit whose allowances are all
*   gone — deleting the last allowance leaves the module enabled, so the gateway keeps returning it.
*/
export const mapActivePolicies = (dtos, resolveNativeToken = () => undefined) => [...dtos.flatMap(toPolicies), ...toAllowlists(dtos, resolveNativeToken).map((policy) => ({
	...policy,
	status: "active"
}))];
