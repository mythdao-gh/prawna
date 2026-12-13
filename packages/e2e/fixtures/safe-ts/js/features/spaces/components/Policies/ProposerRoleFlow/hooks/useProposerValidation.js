import { useCallback, useMemo } from "../../../../../../stubs/react.js";
import { sameAddress } from "../../../../../../@safe-global/utils/utils/addresses.js";
import { addressIsNotCurrentSafe, addressIsNotOwner, addressIsNotReserved } from "../../../../../../@safe-global/utils/utils/validation.js";
import { SMART_CONTRACT_PROPOSER_ERROR } from "../../../../../proposers/public/constants.js";
import { addressIsNotSmartContract } from "../../../../../proposers/public/utils/utils.js";
import useChainId from "../../../../../../hooks/useChainId.js";
import useProposers from "../../../../../../hooks/useProposers.js";
import useSafeInfo from "../../../../../../hooks/useSafeInfo.js";
import { useWeb3ReadOnly } from "../../../../../../hooks/wallets/web3ReadOnly.js";
import { PROPOSER_EXISTS_ERROR, PROPOSER_IS_OWNER_ERROR, PROPOSER_IS_SAFE_ERROR, PROPOSER_RESERVED_ERROR, PROPOSER_SAFE_ERROR_MESSAGE, PROPOSER_SAFE_LOADING_MESSAGE } from "../../../../../../@safe-global/views/features/spaces/components/Policies/ProposerRoleFlow/constants.js";
export const addressIsNotExistingProposer = (proposers, message) => (address) => proposers.some((proposer) => sameAddress(proposer, address)) ? message : undefined;
const validateAgainstPickedSafe = async (value, picked) => {
	const { safeAddress, owners, existingProposers, chainId, provider } = picked;
	const isSafeItself = addressIsNotCurrentSafe(safeAddress, PROPOSER_IS_SAFE_ERROR)(value);
	if (isSafeItself) return isSafeItself;
	const isOwner = addressIsNotOwner(owners, PROPOSER_IS_OWNER_ERROR)(value);
	if (isOwner) return isOwner;
	const isExistingProposer = addressIsNotExistingProposer(existingProposers, PROPOSER_EXISTS_ERROR)(value);
	if (isExistingProposer) return isExistingProposer;
	return addressIsNotSmartContract(chainId, SMART_CONTRACT_PROPOSER_ERROR, provider)(value);
};
// Invalid until the picked Safe, its proposers and its provider load: empty owner lists would pass, and the unscoped provider would read code from the URL chain.
export const useProposerValidation = () => {
	const { safe, safeAddress, safeLoaded, safeError } = useSafeInfo();
	const chainId = useChainId();
	const provider = useWeb3ReadOnly();
	const { data: delegates, isError: delegatesError } = useProposers();
	const owners = useMemo(() => safe.owners.map((owner) => owner.value), [safe.owners]);
	const existingProposers = useMemo(() => delegates?.results.map((delegate) => delegate.delegate) ?? [], [delegates]);
	const delegatesLoadedOrFailed = delegates !== undefined || delegatesError;
	const isReady = safeLoaded && delegatesLoadedOrFailed && provider !== undefined;
	return useCallback(async (value) => {
		const reserved = addressIsNotReserved(PROPOSER_RESERVED_ERROR)(value);
		if (reserved || !safeAddress) return reserved;
		if (!safeLoaded && safeError) return PROPOSER_SAFE_ERROR_MESSAGE;
		if (!isReady) return PROPOSER_SAFE_LOADING_MESSAGE;
		return validateAgainstPickedSafe(value, {
			safeAddress,
			owners,
			existingProposers,
			chainId,
			provider
		});
	}, [
		safeAddress,
		safeLoaded,
		safeError,
		isReady,
		owners,
		existingProposers,
		chainId,
		provider
	]);
};
