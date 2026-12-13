/** A Safe SDK whose `method` resolves to `safeTx`, for flows that build their transaction on mount */
export const safeSDKResolving = (method, safeTx) => ({ [method]: jest.fn().mockResolvedValue(safeTx) });
/** A Safe SDK whose `createTransaction` resolves to `safeTx` */
export const safeSDKCreating = (safeTx) => safeSDKResolving("createTransaction", safeTx);
