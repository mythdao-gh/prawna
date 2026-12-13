import { sameAddress } from "../@safe-global/utils/utils/addresses.js";
import { SAFE_TOKEN_ADDRESSES } from "../config/constants.js";
/**
* Whether the given token address is the SAFE token on the given chain.
* Balance payloads are not consistently checksummed, so the comparison is case-insensitive.
*/
export const isSafeToken = (chainId, address) => sameAddress(SAFE_TOKEN_ADDRESSES[chainId], address);
