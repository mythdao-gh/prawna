import { useMemo } from "../../../../../stubs/react.js";
import useAsync from "../../../../../@safe-global/utils/hooks/useAsync.js";
import { sameAddress } from "../../../../../@safe-global/utils/utils/addresses.js";
import { flattenSafeItems } from "../../../../../hooks/safes/useAllSafesGrouped.js";
import { useChain } from "../../../../../hooks/useChains.js";
import useWallet from "../../../../../hooks/wallets/useWallet.js";
import { createWeb3ReadOnly } from "../../../../../hooks/wallets/web3.js";
import { isSmartContractWallet } from "../../../../../utils/wallets.js";
import { useSpaceSafes } from "../../../public/hooks/useSpaceSafes.js";
/** The flow signs as an EOA, so a wallet that is itself a Safe (e.g. a parent over WalletConnect) cannot grant here. */
export const useParentSafeWallet = (chainId) => {
	const wallet = useWallet();
	const walletAddress = wallet?.address;
	const { allSafes } = useSpaceSafes();
	const chain = useChain(chainId ?? "");
	const provider = useMemo(() => chain ? createWeb3ReadOnly(chain) : undefined, [chain]);
	const isSpaceSafe = useMemo(() => !!chainId && !!walletAddress && flattenSafeItems(allSafes).some((item) => item.chainId === chainId && sameAddress(item.address, walletAddress)), [
		allSafes,
		chainId,
		walletAddress
	]);
	const [isContract] = useAsync(() => {
		if (!chainId || !walletAddress || !provider || isSpaceSafe) return;
		return isSmartContractWallet(chainId, walletAddress, provider).catch(() => false);
	}, [
		chainId,
		walletAddress,
		provider,
		isSpaceSafe
	]);
	return isSpaceSafe || isContract ? walletAddress : undefined;
};
