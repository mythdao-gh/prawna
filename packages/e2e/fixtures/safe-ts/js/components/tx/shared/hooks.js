import { assertTx, assertOnboard, assertChainInfo, assertProvider, assertWallet } from "../../../utils/helpers.js";
import { useContext, useMemo } from "../../../stubs/react.js";
import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
import useSafeInfo from "../../../hooks/useSafeInfo.js";
import { useSafeScope } from "../../../@safe-global/views/components/tx-flow/safe-scope/context.js";
import useWallet, { useSigner } from "../../../hooks/wallets/useWallet.js";
import useOnboard from "../../../hooks/wallets/useOnboard.js";
import { isSafeSigner, isSmartContractWallet } from "../../../utils/wallets.js";
import { dispatchProposerTxSigning, dispatchNestedTxCreation, dispatchOnChainSigning, dispatchTxConfirmation, dispatchTxExecution, dispatchTxProposal, dispatchTxRelay, dispatchTxSigning } from "../../../services/tx/tx-sender/dispatch.js";
import { useHasPendingTxs } from "../../../hooks/usePendingTxs.js";
import { runExecutionPreChecks } from "../../../services/tx/executionPreChecks.js";
import { getSafeTxGas, getNonces } from "../../../services/tx/tx-sender/recommendedNonce.js";
import useAsync from "../../../@safe-global/utils/hooks/useAsync.js";
import { useCurrentChain } from "../../../hooks/useChains.js";
import { FeePayerContext } from "../../tx-flow/FeePayerContext.js";
import { mergePayFromSafeFeeParams } from "../../../features/fee-payment/public/services/mergePayFromSafeFeeParams.js";
import { SafeTxContext } from "../../../@safe-global/views/components/tx-flow/SafeTxContext.js";
import { TxFlowContext } from "../../tx-flow/TxFlowProvider.js";
import { useAppDispatch, useAppSelector } from "../../../store/index.js";
import { selectCurrency } from "../../../store/settingsSlice.js";
import { supportsNestedTxEnvelope } from "../../../services/tx/nestedTxEnvelope.js";
import { useGetWorkspaceNoteProposal } from "../../../features/tx-notes/public/hooks/useWorkspaceNoteDraft.js";
// The in-app nested signer only ever proposes in its parent
const executesImmediately = (signer) => !signer.isSafe && (!signer.isConnectedSafe || signer.threshold === 1);
/**
* Returns transaction action functions for signing, executing and proposing
*
* @returns Object containing signTx, executeTx, signProposerTx, proposeTx
*/
export const useTxActions = () => {
	const { safe } = useSafeInfo();
	const scope = useSafeScope();
	const onboard = useOnboard();
	const signer = useSigner();
	const wallet = useWallet();
	const chain = useCurrentChain();
	const dispatch = useAppDispatch();
	const { feeGasToken } = useContext(SafeTxContext);
	const signStepPaysFromSafe = useContext(FeePayerContext)?.isPayFromSafe ?? false;
	const currency = useAppSelector(selectCurrency);
	const { data: flowData, declared } = useContext(TxFlowContext);
	const nestedChildTx = flowData?.nestedChildTx;
	const getWorkspaceNote = useGetWorkspaceNoteProposal();
	return useMemo(() => {
		// While a scoped Safe's SafeState is still loading, `safe` is `defaultSafeInfo` — the scope's own
		// chainId/safeAddress are already known, so prefer them over the placeholder.
		const safeAddress = scope?.safeAddress ?? safe.address.value;
		const chainId = scope?.chainId ?? safe.chainId;
		// A tx CGW already knows (a proposal) keeps its payload: merging the fee would change its hash.
		const withPayFromSafeFeeParams = (safeTx, isPayFromSafe, txId) => mergePayFromSafeFeeParams({
			safeTx,
			chain,
			isPayFromSafe: isPayFromSafe && !txId,
			feeGasToken,
			chainId,
			safeAddress,
			numberSignatures: safe.threshold,
			currency,
			dispatch,
			scope
		});
		const _propose = async (sender, safeTx, origin) => {
			return dispatchTxProposal({
				chainId,
				safeAddress,
				sender,
				safeTx,
				origin,
				scope,
				nestedTransaction: nestedChildTx,
				declared,
				workspaceNote: getWorkspaceNote()
			});
		};
		// A tx with a txId is already known to CGW, so only the new signature is sent
		const _proposeOrConfirm = async (sender, safeTx, txId, origin) => {
			if (txId) {
				const confirmedTx = await dispatchTxConfirmation({
					chainId,
					safeAddress,
					sender,
					safeTx,
					txId,
					scope
				});
				return confirmedTx.txId;
			}
			const proposedTx = await _propose(sender, safeTx, origin);
			return proposedTx.txId;
		};
		const proposeTx = async (safeTx, origin) => {
			assertTx(safeTx);
			return _propose(wallet?.address || safe.owners[0].value, safeTx, origin);
		};
		const signRelayedTx = async (safeTx, txId, isPayFromSafe) => {
			assertProvider(signer?.provider);
			const { safeTx: txToSign } = await withPayFromSafeFeeParams(safeTx, isPayFromSafe, txId);
			if (await isSmartContractWallet(signer.chainId, signer.address)) {
				throw new Error("Cannot relay an unsigned transaction from a smart contract wallet");
			}
			return {
				signedTx: await dispatchTxSigning(txToSign, signer.provider, txId, scope),
				txId
			};
		};
		const signTx = async (safeTx, txId, origin) => {
			assertTx(safeTx);
			assertProvider(signer?.provider);
			assertOnboard(onboard);
			const { safeTx: txToSign } = await withPayFromSafeFeeParams(safeTx, signStepPaysFromSafe, txId);
			// Smart contract wallets can't sign off-chain
			const viaSafe = isSafeSigner(signer);
			const isSmartAccount = viaSafe || await isSmartContractWallet(signer.chainId, signer.address);
			if (isSmartAccount) {
				// Must match the envelope predicate in dispatchOnChainSigning, or the child tx is lost
				const carriesEnvelope = viaSafe && supportsNestedTxEnvelope(safe.version);
				// The queue rejects unsigned proposals, so the nested signer's EOA signs the child hash first
				if (signer.isSafe && !txId && !carriesEnvelope) {
					assertWallet(wallet);
					const nestedTxId = await dispatchNestedTxCreation({
						safeTx: txToSign,
						wallet,
						parentSafeAddress: signer.address,
						parentProvider: signer.provider,
						chainId,
						safeAddress,
						executed: executesImmediately(signer),
						origin,
						scope,
						nestedTransaction: nestedChildTx,
						declared,
						workspaceNote: getWorkspaceNote()
					});
					return {
						txId: nestedTxId,
						isNestedSigning: true
					};
				}
				const id = txId || (carriesEnvelope ? undefined : (await _propose(signer.address, txToSign, origin)).txId);
				// With an envelope the parent proposes the new child tx, so its note goes along
				const childWorkspaceNote = carriesEnvelope && !txId ? getWorkspaceNote() : undefined;
				const signedTxId = await dispatchOnChainSigning(txToSign, id, signer.provider, chainId, signer.address, safeAddress, viaSafe, executesImmediately(signer), safe.version, scope, signer.isSafe ? declared : undefined, childWorkspaceNote);
				return {
					txId: signedTxId,
					isNestedSigning: viaSafe
				};
			}
			// Otherwise, sign off-chain
			const signedTx = await dispatchTxSigning(txToSign, signer.provider, txId, scope);
			const signedTxId = await _proposeOrConfirm(signer.address, signedTx, txId, origin);
			return {
				txId: signedTxId,
				isNestedSigning: false
			};
		};
		const signProposerTx = async (safeTx, origin) => {
			assertTx(safeTx);
			assertProvider(wallet?.provider);
			assertOnboard(onboard);
			// The proposer picks who pays: Safe account puts the fee in the payload now, as for a first signer.
			const { safeTx: txToSign } = await withPayFromSafeFeeParams(safeTx, signStepPaysFromSafe);
			const signedTx = await dispatchProposerTxSigning(txToSign, wallet, scope);
			const tx = await _propose(wallet.address, signedTx, origin);
			return tx.txId;
		};
		const executeTx = async (txOptions, safeTx, txId, origin, isRelayed, acceptUnverifiedSimulation, sponsorSpaceId, isPayFromSafe = false) => {
			assertTx(safeTx);
			assertProvider(signer?.provider);
			assertOnboard(onboard);
			assertChainInfo(chain);
			// Catch the three GS026 causes (stale nonce, non-signer executor, bad
			// signature) before anything is broadcast — an on-chain GS026
			// revert would cost the user gas for a guaranteed failure (WA-3005).
			await runExecutionPreChecks({
				safeTx,
				safe,
				signerAddress: signer.address,
				scope
			});
			if (isRelayed) {
				// The relayer has no implicit approval, so the last signer of an m/n Safe signs before relaying
				const needsSignature = safeTx.signatures.size < safe.threshold;
				const { signedTx, txId: knownTxId } = needsSignature ? await signRelayedTx(safeTx, txId, isPayFromSafe) : {
					signedTx: safeTx,
					txId
				};
				// Relayed txs must be known to the service
				const relayTxId = !knownTxId || needsSignature ? await _proposeOrConfirm(signer.address, signedTx, knownTxId, origin) : knownTxId;
				await dispatchTxRelay(signedTx, safe, relayTxId, chain, txOptions.gasLimit, acceptUnverifiedSimulation, scope, sponsorSpaceId);
				return {
					txId: relayTxId,
					isExecuted: true
				};
			}
			const viaSafe = isSafeSigner(signer);
			const isSmartAccount = viaSafe || await isSmartContractWallet(signer.chainId, signer.address);
			// A Safe executor never proposes the child tx; the parent proposes it as `nestedTransaction`
			if (!viaSafe && !txId) {
				txId = (await _propose(signer.address, safeTx, origin)).txId;
			}
			// Above threshold 1 a Safe executor only queues and gets back a safeTxHash
			const executed = executesImmediately(signer);
			const executedTxId = await dispatchTxExecution(safe.chainId, safeTx, txOptions, txId, signer.provider, signer.address, safeAddress, isSmartAccount, executed, viaSafe, safe.version, scope, signer.isSafe ? declared : undefined, viaSafe && !txId ? getWorkspaceNote() : undefined);
			return {
				txId: executedTxId,
				isExecuted: executed
			};
		};
		return {
			signTx,
			executeTx,
			signProposerTx,
			proposeTx
		};
	}, [
		safe,
		scope,
		wallet,
		signer,
		onboard,
		chain,
		dispatch,
		signStepPaysFromSafe,
		feeGasToken,
		currency,
		nestedChildTx,
		declared,
		getWorkspaceNote
	]);
};
export const useValidateNonce = (safeTx) => {
	const { safe } = useSafeInfo();
	return !!safeTx && safeTx?.data.nonce === safe.nonce;
};
export const useImmediatelyExecutable = () => {
	const { safe } = useSafeInfo();
	const hasPending = useHasPendingTxs();
	return safe.threshold === 1 && !hasPending;
};
// Check if the executor is the safe itself (it won't work)
export const useIsExecutionLoop = () => {
	const wallet = useWallet();
	const { safeAddress } = useSafeInfo();
	return wallet ? sameAddress(wallet.address, safeAddress) : false;
};
export const useRecommendedNonce = () => {
	const { safeAddress, safe } = useSafeInfo();
	const [recommendedNonce] = useAsync(
		async () => {
			if (!safe.chainId || !safeAddress) return;
			if (!safe.deployed) return 0;
			const nonces = await getNonces(safe.chainId, safeAddress);
			return nonces?.recommendedNonce;
		},
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[
			safeAddress,
			safe.chainId,
			safe.txQueuedTag,
			safe.txHistoryTag
		],
		false
	);
	return recommendedNonce;
};
export const useSafeTxGas = (safeTx) => {
	const { safeAddress, safe } = useSafeInfo();
	// Memoize only the necessary params so that the useAsync hook is not called every time safeTx changes
	const safeTxParams = useMemo(() => {
		return !safeTx?.data?.to ? undefined : {
			to: safeTx?.data.to,
			value: safeTx?.data?.value,
			data: safeTx?.data?.data,
			operation: safeTx?.data?.operation
		};
	}, [
		safeTx?.data.to,
		safeTx?.data.value,
		safeTx?.data.data,
		safeTx?.data.operation
	]);
	const [safeTxGas] = useAsync(() => {
		if (!safe.chainId || !safeAddress || !safeTxParams || !safe.version) return;
		return getSafeTxGas(safe.chainId, safeAddress, safe.version, safeTxParams);
	}, [
		safeAddress,
		safe.chainId,
		safe.version,
		safeTxParams
	]);
	return safeTxGas;
};
export const useAlreadySigned = (safeTx) => {
	const wallet = useSigner();
	const hasSigned = safeTx && wallet && (safeTx.signatures.has(wallet.address.toLowerCase()) || safeTx.signatures.has(wallet.address));
	return Boolean(hasSigned);
};
