/** A native transfer carries no calldata, so there is no contract to check. */
export const isContractCall = (safeTx) => !!safeTx?.data.data && safeTx.data.data !== "0x";
