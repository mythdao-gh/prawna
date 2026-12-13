import { useCallback, useContext, useMemo, useState } from "../../../../stubs/react.js";
import { isPaidFromSafe } from "../../../../@safe-global/utils/utils/isPaidFromSafe.js";
import { getGasPaymentOptions } from "../../../../@safe-global/utils/utils/gasPaymentOptions.js";
import { ZERO_ADDRESS } from "../../../../@safe-global/utils/utils/constants.js";
import { useCurrentChain } from "../../../../hooks/useChains.js";
import useSafeInfo from "../../../../hooks/useSafeInfo.js";
import { SafeTxContext } from "../../../../@safe-global/views/components/tx-flow/SafeTxContext.js";
import { TxFlowContext } from "../../../../components/tx-flow/TxFlowProvider.js";
import { useSafeSponsoredTxs } from "../../../spaces/public/hooks/useSafeSponsoredTxs.js";
import { useAppDispatch, useAppSelector } from "../../../../store/index.js";
import useWallet from "../../../../hooks/wallets/useWallet.js";
import { useSafeShieldForTxData } from "../../../safe-shield/public/hooks/useSafeShield.js";
import { isPayFromSafeAvailable } from "../utils/isPayFromSafeAvailable.js";
import { useFeesPreview } from "./useFeesPreview.js";
import { usePayFromSafeFeePreview } from "./usePayFromSafeFeePreview.js";
import { useGasTokenCandidates } from "../../hooks/useGasTokenCandidates.js";
import { buildFooter, buildPayerControl, resolveChoice } from "../../services/feePayerView.js";
import { selectFeePaymentSourcePreference, setFeePaymentSourcePreference } from "../store/feePaymentSourcePreferenceSlice.js";
const gasTokenLockReason = ({ isLocked, hasGasTokenList }) => {
	if (isLocked) return "SET_AT_SIGNING";
	if (hasGasTokenList) return "ONLY_TOKEN";
	return "GAS_TOKENS_UNAVAILABLE";
};
/** Who pays the fee: Safe account is picked at signing (it changes the payload), a sponsor or the wallet at execution. */
export const useGasPayerSelection = ({ safeTx, offer, step }) => {
	const chain = useCurrentChain();
	const { safe, safeAddress } = useSafeInfo();
	const { feeGasToken } = useContext(SafeTxContext);
	const { txId } = useContext(TxFlowContext);
	const { isPro, left, meter } = useSafeSponsoredTxs();
	const [explicitChoice, setExplicitChoice] = useState();
	const dispatch = useAppDispatch();
	const signerAddress = useWallet()?.address;
	const preferredChoice = useAppSelector((state) => selectFeePaymentSourcePreference(state, signerAddress));
	const signatures = safeTx?.signatures.size ?? 0;
	const isUnsigned = !!safeTx && signatures === 0;
	const isLocked = !!safeTx && isPaidFromSafe(safeTx.data);
	// An unsigned tx CGW already knows is a proposal: its proposer picked who pays, so signing it must not change the hash.
	const isProposal = !!txId && isUnsigned;
	const isChainReady = isPayFromSafeAvailable(chain);
	const chainOptions = useMemo(() => getGasPaymentOptions(chain), [chain]);
	const hasSponsoredOffer = !!offer && !offer.disabledReason;
	const isPlanSponsoring = isPro && chainOptions.includes("SUBSCRIPTION");
	const planState = !isPlanSponsoring ? "FREE" : left === 0 ? "PRO_NO_SPONSORED" : "PRO_SPONSORED_LEFT";
	// The Safe can be asked to pay only on an unsigned payload, and only with a gas token it holds.
	const { candidates, hasGasTokenList } = useGasTokenCandidates(isUnsigned ? {
		to: safeTx.data.to,
		value: safeTx.data.value,
		data: safeTx.data.data,
		operation: safeTx.data.operation
	} : undefined);
	const canPayFromSafe = !isLocked && !isProposal && isChainReady && isUnsigned && candidates.length > 0;
	// Pro with sponsored txs left decides at execution.
	const offersSafeToggle = canPayFromSafe && planState !== "PRO_SPONSORED_LEFT";
	const isSafeOptionShown = offersSafeToggle && !(step === "execute" && hasSponsoredOffer);
	const choice = resolveChoice({
		isLocked,
		explicitChoice,
		preferredChoice,
		step,
		hasSponsoredOffer,
		isSafeOptionShown
	});
	// Prices the quote while Safe account is the choice, the signer estimate otherwise.
	const fees = useFeesPreview({
		isExecution: step === "execute",
		isPayFromSafe: choice === "PAY_FROM_SAFE"
	});
	const currentFee = useMemo(() => ({
		amount: fees.gasFee.amount,
		currency: fees.gasFee.currency,
		fiatAmount: fees.gasFee.fiatAmount,
		note: fees.gasFee.note,
		loading: fees.loading,
		error: fees.error
	}), [
		fees.gasFee,
		fees.loading,
		fees.error
	]);
	// Quoted only while Safe account is the choice; RTK Query dedupes it with `useFeesPreview`'s.
	const quote = usePayFromSafeFeePreview({
		enabled: choice === "PAY_FROM_SAFE" && canPayFromSafe,
		safeTx,
		chain,
		safeAddress,
		gasToken: feeGasToken ?? fees.selectedGasToken ?? ZERO_ADDRESS,
		numberSignatures: safe.threshold
	});
	const safeFee = useMemo(() => {
		if (quote.isLoading || quote.isFetching) return { loading: true };
		if (!quote.data) return { error: !!quote.error };
		// `useFeesPreview` prices the same quote in the gas token's decimals.
		if (fees.loading) return { loading: true };
		return {
			amount: fees.gasFee.amount,
			currency: fees.gasFee.currency,
			fiatAmount: fees.gasFee.fiatAmount
		};
	}, [
		quote.isLoading,
		quote.isFetching,
		quote.data,
		quote.error,
		fees.loading,
		fees.gasFee
	]);
	const view = useMemo(() => {
		if (!safeTx) return null;
		const payer = buildPayerControl({
			isLocked,
			step,
			planState,
			offersSafeToggle,
			hasSponsoredOffer,
			choice
		});
		const paysFromSafe = payer.value === "PAY_FROM_SAFE";
		const sponsored = payer.value === "SPONSORED";
		const tokens = fees.availableGasTokens ?? [];
		const chainNativeToken = chain && {
			address: ZERO_ADDRESS,
			symbol: chain.nativeCurrency.symbol,
			logoUri: chain.nativeCurrency.logoUri
		};
		const nativeToken = tokens.find((t) => t.address === ZERO_ADDRESS) ?? tokens[0] ?? chainNativeToken;
		const gasToken = paysFromSafe ? {
			tokens,
			selected: fees.selectedGasToken ?? nativeToken?.address ?? ZERO_ADDRESS,
			locked: isLocked,
			lockedReason: gasTokenLockReason({
				isLocked,
				hasGasTokenList
			})
		} : {
			// The signer's wallet pays in the chain's currency, never in a token the Safe holds.
			tokens: chainNativeToken ? [chainNativeToken] : [],
			selected: ZERO_ADDRESS,
			locked: true,
			// Without a reason the selector explains the signer-pays case, which is wrong when Pro plan pays.
			lockedReason: sponsored ? "SPONSORED" : undefined
		};
		const gasFee = paysFromSafe && !isLocked ? safeFee : currentFee;
		const executionFee = fees.executionFee.isFree ? {} : {
			amount: fees.executionFee.amount,
			currency: fees.executionFee.currency,
			fiatAmount: fees.executionFee.fiatAmount
		};
		// Only what the Safe pays adds up to a total.
		const totalOutgoing = isLocked || paysFromSafe ? fees.totalOutgoing : undefined;
		const footer = buildFooter({
			offer,
			chainSponsorsPlans: chainOptions.includes("SUBSCRIPTION"),
			planState,
			left,
			meter
		});
		return {
			payer,
			gasToken,
			executionFee,
			gasFee,
			sponsored,
			// Only an execution offer can be the chain's free relays; at signing the plan is the only sponsor.
			sponsorKind: offer && offer.option !== "SUBSCRIPTION" ? "free" : "plan",
			totalOutgoing,
			footer,
			safeHasEnoughGas: paysFromSafe ? fees.safeHasEnoughGas : undefined
		};
	}, [
		safeTx,
		isLocked,
		hasGasTokenList,
		step,
		planState,
		offersSafeToggle,
		hasSponsoredOffer,
		choice,
		chain,
		fees.availableGasTokens,
		fees.selectedGasToken,
		fees.executionFee,
		fees.totalOutgoing,
		fees.safeHasEnoughGas,
		currentFee,
		safeFee,
		offer,
		chainOptions,
		left,
		meter
	]);
	// Only explicit Safe account / Signer wallet picks are remembered, so a fallback never overwrites them.
	const setChoice = useCallback((next) => {
		setExplicitChoice(next);
		if (!signerAddress || !isSafeOptionShown || next === "SPONSORED") return;
		dispatch(setFeePaymentSourcePreference({
			signerAddress,
			source: next
		}));
	}, [
		dispatch,
		signerAddress,
		isSafeOptionShown
	]);
	const isPayFromSafe = isLocked || choice === "PAY_FROM_SAFE";
	// Safe Shield simulates the payload about to be signed, Safe-pays fee params included.
	useSafeShieldForTxData(isPayFromSafe ? fees.previewedSafeTx : undefined);
	return {
		view,
		choice,
		setChoice,
		isLocked,
		isPayFromSafe,
		isQuoteLoading: isPayFromSafe && !isLocked && (!!fees.loading || !!safeFee.loading),
		hasQuoteError: isPayFromSafe && !isLocked && !!safeFee.error,
		safeCannotCoverFee: isLocked && fees.safeHasEnoughGas === false,
		planState,
		fees,
		onGasTokenChange: fees.onGasTokenChange
	};
};
