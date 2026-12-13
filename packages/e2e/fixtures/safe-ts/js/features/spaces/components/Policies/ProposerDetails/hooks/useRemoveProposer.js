import { useCallback, useState } from "../../../../../../stubs/react.js";
import { useDelegatesDeleteDelegateV1Mutation } from "../../../../../../@safe-global/store/gateway/AUTO_GENERATED/delegates.js";
import { asError } from "../../../../../../@safe-global/utils/services/exceptions/utils.js";
import { sameAddress } from "../../../../../../@safe-global/utils/utils/addresses.js";
import { WORKSPACE_CONFIRMATION_HIDE_MS } from "../../../../constants.js";
import { usesV1DelegateEndpoint, signProposerDelegation } from "../../../../../proposers/public/utils/utils.js";
import { useDelegateMutations } from "../../../../../../@safe-global/utils/hooks/useDelegateMutations.js";
import { useAddressBookItem } from "../../../../../../hooks/useAllAddressBooks.js";
import { useChain } from "../../../../../../hooks/useChains.js";
import useOnboard from "../../../../../../hooks/wallets/useOnboard.js";
import { assertWalletChain, getAssertedChainSigner } from "../../../../../../services/tx/tx-sender/sdk.js";
import { useAppDispatch } from "../../../../../../store/index.js";
import { showNotification } from "../../../../../../store/notificationsSlice.js";
import { formatContactLabel } from "../../../../../../@safe-global/views/features/spaces/components/Policies/utils/policyLabel.js";
export const REMOVE_PROPOSER_NOT_ALLOWED = "Only the signer who granted this proposer role, or the proposer themselves, can remove it";
/** The grant the wallet made, or any grant when the proposer removes itself. Another owner gets none. */
export const getRemovableGrantDelegator = (proposer, walletAddress) => {
	const ownGrant = proposer.delegatedBy.find((grant) => sameAddress(grant.delegator, walletAddress));
	if (ownGrant) return ownGrant.delegator;
	return sameAddress(proposer.proposer, walletAddress) ? proposer.delegatedBy[0]?.delegator : undefined;
};
/** Mirrors the Safe settings proposer removal for a delegator that is an EOA. */
export const useRemoveProposer = (ref, onRemoved) => {
	const onboard = useOnboard();
	const dispatch = useAppDispatch();
	const [deleteDelegateV1] = useDelegatesDeleteDelegateV1Mutation();
	const { deleteDelegate } = useDelegateMutations();
	const [isRemoving, setIsRemoving] = useState(false);
	const [error, setError] = useState();
	const { chainId, address: safeAddress } = ref.policy.safe;
	const chain = useChain(chainId);
	const delegateAddress = ref.proposer.proposer;
	const proposerName = useAddressBookItem(delegateAddress, chainId)?.name;
	const safeName = useAddressBookItem(safeAddress, chainId)?.name;
	const removeProposer = useCallback(async () => {
		setError(undefined);
		if (!onboard || !chain) {
			setError(new Error("Please connect your wallet first"));
			return;
		}
		setIsRemoving(true);
		try {
			const wallet = await assertWalletChain(onboard, chainId);
			const delegator = getRemovableGrantDelegator(ref.proposer, wallet.address);
			if (!delegator) throw new Error(REMOVE_PROPOSER_NOT_ALLOWED);
			const signer = await getAssertedChainSigner(wallet.provider);
			const signature = await signProposerDelegation({
				chain,
				wallet,
				proposerAddress: delegateAddress,
				safeAddress,
				action: "delete",
				signer
			});
			if (usesV1DelegateEndpoint(chain, wallet)) {
				await deleteDelegateV1({
					chainId,
					delegateAddress,
					deleteDelegateDto: {
						delegate: delegateAddress,
						delegator,
						signature
					}
				}).unwrap();
			} else {
				await deleteDelegate({
					chain,
					delegateAddress,
					deleteDelegateDto: {
						delegator,
						safe: safeAddress,
						signature
					}
				});
			}
			const proposerLabel = formatContactLabel(delegateAddress, proposerName);
			const safeLabel = formatContactLabel(safeAddress, safeName);
			dispatch(showNotification({
				variant: "success",
				groupKey: "delete-proposer-success",
				autoHideDuration: WORKSPACE_CONFIRMATION_HIDE_MS,
				title: "Proposer deleted successfully!",
				message: `${proposerLabel} cannot suggest transactions for ${safeLabel} anymore.`
			}));
			onRemoved();
		} catch (err) {
			setError(asError(err));
		} finally {
			setIsRemoving(false);
		}
	}, [
		onboard,
		chainId,
		chain,
		safeAddress,
		safeName,
		delegateAddress,
		proposerName,
		ref,
		deleteDelegateV1,
		deleteDelegate,
		dispatch,
		onRemoved
	]);
	const resetError = useCallback(() => setError(undefined), []);
	return {
		removeProposer,
		isRemoving,
		error,
		resetError
	};
};
