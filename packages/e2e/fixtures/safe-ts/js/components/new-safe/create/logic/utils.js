import { isSmartContract } from "../../../../utils/wallets.js";
import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { createWeb3ReadOnly, getRpcServiceUrl } from "../../../../hooks/wallets/web3.js";
import { predictAddressBasedOnReplayData } from "../../../../features/multichain/public/utils/utils.js";
export const getAvailableSaltNonce = async (customRpcs, replayedSafe, chainInfos, knownSafeAddresses) => {
	let isAvailableOnAllChains = true;
	const allRPCs = chainInfos.map((chain) => {
		const rpcUrl = customRpcs?.[chain.chainId] || getRpcServiceUrl(chain.rpcUri);
		// Turn into Eip1993Provider
		return {
			rpcUrl,
			chainId: chain.chainId
		};
	});
	for (const chain of chainInfos) {
		const rpcUrl = allRPCs.find((rpc) => chain.chainId === rpc.chainId)?.rpcUrl;
		if (!rpcUrl) {
			throw new Error(`No RPC available for  ${chain.chainName}`);
		}
		const web3ReadOnly = createWeb3ReadOnly(chain, rpcUrl);
		if (!web3ReadOnly) {
			throw new Error("Could not initiate RPC");
		}
		const safeAddress = await predictAddressBasedOnReplayData(replayedSafe, web3ReadOnly);
		const isKnown = knownSafeAddresses.some((knownAddress) => sameAddress(knownAddress, safeAddress));
		if (isKnown || await isSmartContract(safeAddress, web3ReadOnly)) {
			// We found a chain where the nonce is used up
			isAvailableOnAllChains = false;
			break;
		}
	}
	// Safe is already deployed so we try the next saltNonce
	if (!isAvailableOnAllChains) {
		return getAvailableSaltNonce(customRpcs, {
			...replayedSafe,
			saltNonce: (Number(replayedSafe.saltNonce) + 1).toString()
		}, chainInfos, knownSafeAddresses);
	}
	return replayedSafe.saltNonce;
};
