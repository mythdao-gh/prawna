import { FEATURES, hasFeature } from "../@safe-global/utils/utils/chains.js";
import { TOKEN_LISTS } from "../store/settingsSlice.js";
/** The `trusted` value balance requests on `chain` send; CGW keys its Zerion snapshot by it, so all must agree. */
export const isTrustedTokenList = (chain, tokenList) => hasFeature(chain, FEATURES.PORTFOLIO_ENDPOINT) && tokenList !== TOKEN_LISTS.ALL && hasFeature(chain, FEATURES.DEFAULT_TOKENLIST);
