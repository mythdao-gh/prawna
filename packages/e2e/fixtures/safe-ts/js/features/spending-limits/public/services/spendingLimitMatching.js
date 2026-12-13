import { parseUnits } from "../../../../stubs/ethers.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
/**
* Tells whether an on-chain limit belongs to a given spender and token.
*
* @param limit - A limit as the chain holds it.
* @param beneficiary - The spender to test it against.
* @param tokenAddress - The token to test it against.
* @returns `true` when `limit` is that spender's limit for that token.
*
* @remarks
* The AllowanceModule files every allowance under `(safe, delegate, token)`, so this pair names
* exactly one limit. Pairing a form row with the chain by position would break when a row moves.
*/
export const isSpendingLimitFor = (limit, beneficiary, tokenAddress) => sameAddress(limit.beneficiary, beneficiary) && sameAddress(limit.token.address, tokenAddress);
/**
* Compares a limit as the form holds it against the limit the Safe holds on chain.
*
* @param value - One row of the form: `amount` as typed (`'100'`), `resetTime` in minutes.
* @param onChain - The limit the Safe holds, whose `amount` is in base units (`'100000000'` for six
*   decimals) and so is never comparable with `value.amount` as text.
* @returns `true` when amount and period both match; `false` when the token's decimals are unknown,
*   leaving nothing to convert with.
* @throws When `value.amount` cannot be parsed — half-typed, or more precise than the token allows.
*
* @remarks
* The one place "did this change?" is decided: the transaction builder, the summary and the gate on
* `Next` all ask it, so the page, the batch and the button cannot drift apart.
*/
export const isSameAllowance = (value, onChain) => {
	const { decimals } = onChain.token;
	if (decimals == null) return false;
	return parseUnits(value.amount, decimals) === BigInt(onChain.amount) && Number(value.resetTime) === Number(onChain.resetTimeMin);
};
