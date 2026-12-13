import { getAddress, isAddress } from "../../../stubs/ethers.js";
/**
* Checksums the given address
* @param address ethereum address
* @returns the checksummed address if the given address is valid otherwise returns the address unchanged
*/
export const checksumAddress = (address) => {
	return isAddress(address) ? getAddress(address) : address;
};
export const isChecksummedAddress = (address) => {
	if (!isAddress(address)) {
		return false;
	}
	try {
		return getAddress(address) === address;
	} catch {
		return false;
	}
};
export const sameAddress = (firstAddress, secondAddress) => {
	if (!firstAddress || !secondAddress) {
		return false;
	}
	return firstAddress.toLowerCase() === secondAddress.toLowerCase();
};
/**
* Parses a string that may/may not contain an address and returns the `prefix` and checksummed `address`
* @param value (prefixed) address
* @returns `prefix` and checksummed `address`
*/
export const parsePrefixedAddress = (value) => {
	let [prefix, address] = value.split(":");
	if (!address) {
		address = value;
		prefix = "";
	}
	return {
		prefix: prefix || undefined,
		address: checksumAddress(address)
	};
};
export const formatPrefixedAddress = (address, prefix) => {
	return prefix ? `${prefix}:${address}` : address;
};
export const cleanInputValue = (value) => {
	const regex = /(?:([^\s:]+):)?(0x[a-f0-9]{40})\b/i;
	const match = value.match(regex);
	// if match, return the address with optional prefix
	if (match) return match[0];
	// if no match, return the original value
	return value;
};
