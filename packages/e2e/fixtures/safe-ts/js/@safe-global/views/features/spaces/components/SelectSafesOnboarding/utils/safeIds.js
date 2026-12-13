import { MULTICHAIN_SAFE_KEY_PREFIX } from "../constants.js";
/** Form key for a single-chain safe (also the leaf key for a multi-chain child). */
export const getSafeId = (safeItem) => `${safeItem.chainId}:${safeItem.address}`;
/** Form key for a multi-chain parent — a UI grouping only, never sent to the backend. */
export const getMultiChainSafeId = (mcSafe) => `${MULTICHAIN_SAFE_KEY_PREFIX}${mcSafe.address}`;
