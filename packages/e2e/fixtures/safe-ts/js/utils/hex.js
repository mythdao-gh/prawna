export const isEmptyHexData = (encodedData) => encodedData !== "" && isNaN(parseInt(encodedData, 16));
export const numberToHex = (value) => `0x${value.toString(16)}`;
