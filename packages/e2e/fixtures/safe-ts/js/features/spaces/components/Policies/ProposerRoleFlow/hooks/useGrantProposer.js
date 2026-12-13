import { useCallback, useState } from "../../../../../../stubs/react.js";
import { useDelegatesPostDelegateV1Mutation } from "../../../../../../@safe-global/store/gateway/AUTO_GENERATED/delegates.js";
import { asError } from "../../../../../../@safe-global/utils/services/exceptions/utils.js";
import { shortenAddress } from "../../../../../../@safe-global/utils/utils/formatters.js";
import { sanitizeName } from "../../../../../../@safe-global/utils/validation/names.js";
import { PROPOSER_LABEL_PLACEHOLDER, SMART_CONTRACT_PROPOSER_ERROR } from "../../../../../proposers/public/constants.js";
import { addressIsNotSmartContract, usesV1DelegateEndpoint, signProposerDelegation } from "../../../../../proposers/public/utils/utils.js";
import { useDelegateMutations } from "../../../../../../@safe-global/utils/hooks/useDelegateMutations.js";
import { useMergedAddressBooks } from "../../../../../../hooks/useAllAddressBooks.js";
import useChainId from "../../../../../../hooks/useChainId.js";
import { useChain } from "../../../../../../hooks/useChains.js";
import useSafeAddress from "../../../../../../hooks/useSafeAddress.js";
import useOnboard from "../../../../../../hooks/wallets/useOnboard.js";
import useWallet from "../../../../../../hooks/wallets/useWallet.js";
import { useWeb3ReadOnly } from "../../../../../../hooks/wallets/web3ReadOnly.js";
import { MixpanelEventParams } from "../../../../../../services/analytics/mixpanel-events.js";
import { trackEvent } from "../../../../../../services/analytics/index.js";
import { POLICY_EVENTS } from "../../../../../../services/analytics/events/policies.js";
import { SPACE_LABELS } from "../../../../../../services/analytics/events/spaces.js";
import { assertWalletChain, getAssertedChainSigner } from "../../../../../../services/tx/tx-sender/sdk.js";
import { useAppDispatch } from "../../../../../../store/index.js";
import { upsertAddressBookEntries } from "../../../../../../store/addressBookSlice.js";
import { showNotification } from "../../../../../../store/notificationsSlice.js";
import { WORKSPACE_CONFIRMATION_HIDE_MS } from "../../../../constants.js";
import { formatContactLabel } from "../../../../../../@safe-global/views/features/spaces/components/Policies/utils/policyLabel.js";
import { useAddOrRequestWorkspaceContact } from "../../../../hooks/useAddOrRequestWorkspaceContact.js";
import { useIsAdmin } from "../../../../public/hooks/useSpaceMembers.js";
const signDelegation = async (onboard, chain, safeAddress, proposer) => {
	// The Safe comes from a dropdown, not the URL, so the wallet may sit on any chain at submit time.
	const activeWallet = await assertWalletChain(onboard, chain.chainId);
	const useV1Endpoint = usesV1DelegateEndpoint(chain, activeWallet);
	const signer = await getAssertedChainSigner(activeWallet.provider);
	const signature = await signProposerDelegation({
		chain,
		wallet: activeWallet,
		proposerAddress: proposer,
		safeAddress,
		action: "add",
		signer
	});
	return {
		signature,
		useV1Endpoint,
		delegator: activeWallet.address
	};
};
export const useGrantProposer = () => {
	const wallet = useWallet();
	const onboard = useOnboard();
	const chainId = useChainId();
	const chain = useChain(chainId);
	const safeAddress = useSafeAddress();
	const provider = useWeb3ReadOnly();
	const dispatch = useAppDispatch();
	const addOrRequestContact = useAddOrRequestWorkspaceContact({ source: SPACE_LABELS.proposer_role_flow });
	const isAdmin = useIsAdmin();
	const { get: getContact } = useMergedAddressBooks(chainId);
	const [addDelegateV1] = useDelegatesPostDelegateV1Mutation();
	const { addDelegate } = useDelegateMutations();
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [error, setError] = useState();
	const [blockedReason, setBlockedReason] = useState();
	const reset = useCallback(() => {
		setError(undefined);
		setBlockedReason(undefined);
	}, []);
	const submitDelegation = useCallback(async (chain, proposer, { signature, useV1Endpoint, delegator }) => {
		const createDelegateDto = {
			delegate: proposer,
			delegator,
			label: PROPOSER_LABEL_PLACEHOLDER,
			signature,
			safe: safeAddress
		};
		if (useV1Endpoint) {
			await addDelegateV1({
				chainId: chain.chainId,
				createDelegateDto
			}).unwrap();
		} else {
			await addDelegate({
				chain,
				createDelegateDto
			});
		}
	}, [
		safeAddress,
		addDelegateV1,
		addDelegate
	]);
	const announceSuccess = useCallback((proposer, rawName, safeLabel) => {
		const name = sanitizeName(rawName);
		const proposerLabel = formatContactLabel(proposer, name);
		// A member's request waits for an admin, so a new contact is also kept in their local address book
		if (!isAdmin && !getContact(proposer, chainId)) {
			dispatch(upsertAddressBookEntries({
				chainIds: [chainId],
				address: proposer,
				name
			}));
		}
		void addOrRequestContact({
			address: proposer,
			name,
			chainIds: [chainId]
		});
		dispatch(showNotification({
			variant: "success",
			groupKey: "add-proposer-success",
			autoHideDuration: WORKSPACE_CONFIRMATION_HIDE_MS,
			title: "Proposer added successfully!",
			message: `${proposerLabel} can now suggest transactions for ${safeLabel}.`
		}));
	}, [
		dispatch,
		addOrRequestContact,
		chainId,
		isAdmin,
		getContact
	]);
	const grantProposerRole = useCallback(async ({ proposer, name }, safeLabel) => {
		trackEvent(POLICY_EVENTS.PROPOSER_SUBMITTED, { [MixpanelEventParams.CHAIN_ID]: chainId });
		if (!wallet || !onboard || !safeAddress || !chain) return false;
		reset();
		setIsSubmitting(true);
		try {
			const smartContractError = await addressIsNotSmartContract(chainId, SMART_CONTRACT_PROPOSER_ERROR, provider)(proposer);
			if (smartContractError) {
				setBlockedReason(smartContractError);
				return false;
			}
			const signed = await signDelegation(onboard, chain, safeAddress, proposer);
			await submitDelegation(chain, proposer, signed);
			announceSuccess(proposer, name, safeLabel ?? shortenAddress(safeAddress));
			return true;
		} catch (err) {
			setError(asError(err));
			return false;
		} finally {
			setIsSubmitting(false);
		}
	}, [
		wallet,
		onboard,
		safeAddress,
		chainId,
		chain,
		provider,
		reset,
		submitDelegation,
		announceSuccess
	]);
	return {
		grantProposerRole,
		isSubmitting,
		error,
		blockedReason,
		reset
	};
};
