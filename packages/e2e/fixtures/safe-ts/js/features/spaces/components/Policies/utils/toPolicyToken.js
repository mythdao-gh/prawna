import { shortenAddress } from "../../../../../@safe-global/utils/utils/formatters.js";
/** A token the gateway does not know still has to render its amount, so it shows base units. */
const unknownToken = (address) => ({
	address,
	symbol: shortenAddress(address),
	decimals: 0,
	logoUri: null
});
export const toPolicyToken = (tokenAddress, tokenMetadata) => tokenMetadata ? {
	address: tokenAddress,
	symbol: tokenMetadata.symbol,
	decimals: tokenMetadata.decimals,
	logoUri: tokenMetadata.logoUri
} : unknownToken(tokenAddress);
