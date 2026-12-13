export const pairKey = (tokenAddress, recipient) => `${tokenAddress.toLowerCase()}:${recipient.toLowerCase()}`;
/** Case-insensitive `token:recipient` keys; the native token is the zero address. */
export const getAllowlistPairKeys = (rules) => new Set(rules.flatMap(({ tokenAddress, recipients }) => recipients.map((recipient) => pairKey(tokenAddress, recipient))));
