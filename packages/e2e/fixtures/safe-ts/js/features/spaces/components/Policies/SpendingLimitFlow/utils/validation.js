import { sameAddress } from "../../../../../../@safe-global/utils/utils/addresses.js";
import { validateAmount, validateDecimalLength } from "../../../../../../@safe-global/utils/utils/validation.js";
import { isSpendingLimitFor } from "../../../../../spending-limits/public/services/spendingLimitMatching.js";
import { validateSpendingLimitAmount } from "../../../../../spending-limits/public/services/spendingLimitValidation.js";
import { DUPLICATE_SPENDER_ERROR, DUPLICATE_TOKEN_ERROR, EXISTING_LIMIT_ERROR } from "../../../../../../@safe-global/views/features/spaces/components/Policies/SpendingLimitFlow/constants.js";
/** `setAllowance` is keyed on (safe, delegate, token): a second row for the same spender would overwrite the first. */
export const validateUniqueSpender = (address, otherAddresses) => otherAddresses.some((other) => sameAddress(other, address)) ? DUPLICATE_SPENDER_ERROR : undefined;
export const validateUniqueToken = (tokenAddress, siblingTokens) => siblingTokens.some((other) => sameAddress(other, tokenAddress)) ? DUPLICATE_TOKEN_ERROR : undefined;
/** Numeric → decimals → uint96, as the Safe-level form. `decimals` is unknown until a token is picked. */
export const validateLimitAmount = (value, decimals) => validateAmount(value) || validateDecimalLength(value, decimals) || validateSpendingLimitAmount(value, decimals);
/** The selected Safe already limits this token for this spender; changing it is the edit flow's job (WA-3156). */
export const validateNoExistingLimit = (tokenAddress, spenderAddress, existing) => spenderAddress !== "" && existing?.some((limit) => isSpendingLimitFor(limit, spenderAddress, tokenAddress)) ? EXISTING_LIMIT_ERROR : undefined;
/** Token addresses the spender already has a limit for on the selected Safe — hidden from their token rows. */
export const existingTokensForSpender = (spenderAddress, existing) => spenderAddress === "" ? [] : (existing ?? []).filter((limit) => sameAddress(limit.beneficiary, spenderAddress)).map((limit) => limit.token.address);
