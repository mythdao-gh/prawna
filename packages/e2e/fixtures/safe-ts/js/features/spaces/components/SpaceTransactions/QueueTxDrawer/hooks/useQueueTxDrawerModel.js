import { useEffect, useRef } from "../../../../../../stubs/react.js";
import { useTransactionsGetTransactionByIdV1Query } from "../../../../../../@safe-global/store/gateway/AUTO_GENERATED/transactions.js";
import { shortenAddress } from "../../../../../../@safe-global/utils/utils/formatters.js";
import { useSetsUntrustedFallbackHandler } from "../../../../../../components/tx/confirmation-views/SettingsChange/UntrustedFallbackHandlerTxAlert.js";
import useIsExpiredSwap from "../../../../../swap/public/hooks/useIsExpiredSwap.js";
import { useSafeNameResolver } from "../../../../../../hooks/useAllAddressBooks.js";
import useChains, { useChain } from "../../../../../../hooks/useChains.js";
import { useIsNestedSafeOwner } from "../../../../../../hooks/useIsNestedSafeOwner.js";
import { useSafeDisplayName } from "../../../../../../hooks/useSafeDisplayName.js";
import useSafeInfo from "../../../../../../hooks/useSafeInfo.js";
import useWallet from "../../../../../../hooks/wallets/useWallet.js";
import { useAppSelector } from "../../../../../../store/index.js";
import { selectPendingTxById } from "../../../../../../store/pendingTxsSlice.js";
import { getNonce } from "../../utils.js";
import { getAlerts, getConflicts } from "../utils/conflicts.js";
import { getSecurityIssues, isSecurityOpen } from "../utils/issues.js";
import { getKnownNestedOwner, getSignatures, getWaitingOn } from "../utils/signatures.js";
import { getSummaryStatus } from "../utils/status.js";
import { getSummaryRows } from "../utils/summary.js";
import { getTechnical } from "../utils/technical.js";
import { getTypeSection } from "../utils/typeSection.js";
import { getDrawerWarnings, getHeader, getMultisigExecution, getNote, getSafeApp, getScopeSafeVersion, getSummaryKey } from "../utils/modelSections.js";
/** Refetches the details when the row's summary moves (someone signed, the status changed), not on mount */
const useRefetchOnSummaryChange = (txId, summaryKey, refetch) => {
	const last = useRef({
		txId,
		summaryKey
	});
	useEffect(() => {
		const previous = last.current;
		last.current = {
			txId,
			summaryKey
		};
		if (previous.txId === txId && previous.summaryKey !== summaryKey) void refetch();
	}, [
		txId,
		summaryKey,
		refetch
	]);
};
const useTxDetails = (chainId, tx) => {
	const { currentData: details, isError, isFetching, refetch } = useTransactionsGetTransactionByIdV1Query({
		chainId,
		id: tx.id
	});
	useRefetchOnSummaryChange(tx.id, getSummaryKey(tx), refetch);
	return {
		details,
		isError,
		isFetching,
		refetch,
		isLoading: !details && !isError,
		hasFailed: isError && !details
	};
};
/**
* The drawer's content for one queued transaction. Renders from the row's summary at once and fills in what only the
* details have (signers, transaction data, decoded calls) once they arrive. Call inside the transaction's SafeScope.
*/
export const useQueueTxDrawerModel = ({ entry, all, signers, onOpen }) => {
	const { chainId, safeAddress, status, nextNonce } = entry;
	const tx = entry.item.transaction;
	const { details, isError, isFetching, refetch, isLoading: detailsLoading, hasFailed: detailsError } = useTxDetails(chainId, tx);
	const { configs: chains } = useChains();
	const chain = useChain(chainId);
	const { safe } = useSafeInfo();
	const resolveSafeName = useSafeNameResolver();
	const safeDisplayName = useSafeDisplayName(safeAddress, chainId);
	const safeName = safeDisplayName || shortenAddress(safeAddress);
	const expired = useIsExpiredSwap(tx.txInfo);
	const isNestedOwner = useIsNestedSafeOwner();
	const wallet = useWallet();
	const untrustedFallbackHandler = useSetsUntrustedFallbackHandler(details?.txData);
	const isPending = !!useAppSelector((state) => selectPendingTxById(state, tx.id));
	const retry = () => void refetch();
	const source = {
		tx,
		details,
		detailsLoading,
		safeAddress,
		chainId,
		chain,
		chains
	};
	const native = chain?.nativeCurrency;
	const warnings = getDrawerWarnings({
		tx,
		safeAddress,
		chain,
		chains,
		expired
	});
	const resolveName = (address) => resolveSafeName(address, chainId) || undefined;
	const signatures = getSignatures({
		tx,
		details,
		detailsLoading,
		status,
		wallets: signers,
		resolveName,
		safeName,
		isNestedOwner: getKnownNestedOwner(isNestedOwner, signers, wallet?.address)
	});
	const issues = getSecurityIssues({
		entry,
		warnings,
		details,
		untrustedFallbackHandler,
		isPending
	});
	const model = {
		id: tx.id,
		header: getHeader({
			tx,
			native,
			safeAddress,
			safeName,
			chain
		}),
		alerts: getAlerts({ warnings }),
		summary: {
			status: getSummaryStatus({
				status,
				nonce: getNonce(tx),
				nextNonce,
				missing: Math.max(0, signatures.threshold - signatures.count),
				waitingOn: getWaitingOn(signatures)
			}),
			app: getSafeApp(tx),
			rows: getSummaryRows(source, native, safeDisplayName || undefined)
		},
		conflicts: getConflicts({
			entry,
			all,
			native,
			onOpen
		}),
		issues,
		securityOpen: isSecurityOpen(issues),
		note: getNote({
			tx,
			chain,
			execution: getMultisigExecution(details),
			resolveName
		}),
		typeSection: getTypeSection(source, {
			native,
			expired,
			detailsError
		}),
		technical: getTechnical({
			details,
			isLoading: isFetching,
			isError,
			onRetry: retry,
			chainId,
			safeAddress,
			safeVersion: getScopeSafeVersion(safe, chainId)
		}),
		signatures,
		detailsError: detailsError ? { onRetry: retry } : undefined
	};
	return {
		model,
		details,
		expired
	};
};
