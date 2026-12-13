import { safeParseUnits } from "../../@safe-global/utils/utils/formatters.js";
import { Interface } from "../../stubs/ethers.js";
import { sameAddress } from "../../@safe-global/utils/utils/addresses.js";
// CryptoKitties Contract Addresses by network
// This is an exception made for a popular NFT that's not ERC721 standard-compatible,
// so we can allow the user to transfer the assets by using `transfer` instead of
// the standard `safeTransferFrom` method.
const CryptoKittiesContract = "0x06012c8cf97bead5deae237070f9587f8e7a266d";
const encodeERC20TransferData = (to, value) => {
	const erc20Abi = ["function transfer(address to, uint256 value)"];
	const contractInterface = new Interface(erc20Abi);
	return contractInterface.encodeFunctionData("transfer", [to, value]);
};
const encodeERC721TransferData = (from, to, tokenId) => {
	const erc721Abi = ["function safeTransferFrom(address from, address to, uint256 tokenId)"];
	const contractInterface = new Interface(erc721Abi);
	return contractInterface.encodeFunctionData("safeTransferFrom", [
		from,
		to,
		tokenId
	]);
};
export const createTokenTransferParams = (recipient, amount, decimals, tokenAddress) => {
	const isNativeToken = parseInt(tokenAddress, 16) === 0;
	const value = safeParseUnits(amount, decimals)?.toString() || "0";
	return isNativeToken ? {
		to: recipient,
		value,
		data: "0x"
	} : {
		to: tokenAddress,
		value: "0",
		data: encodeERC20TransferData(recipient, value)
	};
};
/** Transfer params per recipient; recipients whose token is not in `tokens` are skipped. */
export const createMultiTokenTransferParams = (recipients, tokens) => recipients.flatMap(({ recipient, amount, tokenAddress }) => {
	const token = tokens.find((item) => sameAddress(item.tokenInfo.address, tokenAddress));
	return token ? [createTokenTransferParams(recipient, amount, token.tokenInfo.decimals, tokenAddress)] : [];
});
export const createNftTransferParams = (from, to, tokenId, tokenAddress) => {
	let data = encodeERC721TransferData(from, to, tokenId);
	// An exception made for CryptoKitties, which is not ERC721 standard-compatible
	if (sameAddress(tokenAddress, CryptoKittiesContract)) {
		data = encodeERC20TransferData(to, tokenId);
	}
	return {
		to: tokenAddress,
		value: "0",
		data
	};
};
