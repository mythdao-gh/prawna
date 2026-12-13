import { SafeCreationEvent, safeCreationSubscribe } from "../public/services/safeCreationEvents.js";
import { getBlockExplorerLink } from "../../../@safe-global/utils/utils/chains.js";
import { useEffect } from "../../../stubs/react.js";
import { formatError } from "../../../@safe-global/utils/utils/formatters.js";
import { showNotification } from "../../../store/notificationsSlice.js";
import { useAppDispatch } from "../../../store/index.js";
import { useCurrentChain } from "../../../hooks/useChains.js";
import useSafeAddress from "../../../hooks/useSafeAddress.js";
import { isWalletRejection } from "../../../utils/wallets.js";
import { cgwApi } from "../../../@safe-global/store/gateway/AUTO_GENERATED/owners.js";
const SafeCreationNotifications = {
	[SafeCreationEvent.PROCESSING]: "Validating...",
	[SafeCreationEvent.RELAYING]: "Validating...",
	[SafeCreationEvent.INDEXED]: "Successfully executed.",
	[SafeCreationEvent.FAILED]: "Failed.",
	[SafeCreationEvent.REVERTED]: "Reverted. Please check your gas settings."
};
var Variant = /* @__PURE__ */ function(Variant) {
	Variant["INFO"] = "info";
	Variant["SUCCESS"] = "success";
	Variant["ERROR"] = "error";
	return Variant;
}(Variant || {});
const usePendingSafeNotifications = () => {
	const dispatch = useAppDispatch();
	const chain = useCurrentChain();
	const safeAddress = useSafeAddress();
	useEffect(() => {
		if (!chain) return;
		const entries = Object.entries(SafeCreationNotifications);
		const unsubFns = entries.map(([event, baseMessage]) => safeCreationSubscribe(event, async (detail) => {
			const isError = "error" in detail;
			if (isError && isWalletRejection(detail.error)) return;
			const isSuccess = event === SafeCreationEvent.INDEXED;
			const message = isError ? `${baseMessage} ${formatError(detail.error)}` : baseMessage;
			const txHash = "txHash" in detail ? detail.txHash : undefined;
			const groupKey = "groupKey" in detail && detail.groupKey ? detail.groupKey : txHash || "";
			const link = chain && txHash ? getBlockExplorerLink(chain, txHash) : undefined;
			// Fetch all owned safes after the Safe has been deployed
			if (isSuccess) {
				dispatch(cgwApi.util.invalidateTags(["owners"]));
			}
			dispatch(showNotification({
				title: "Safe account activation",
				message,
				detailedMessage: isError ? detail.error.message : undefined,
				groupKey,
				variant: isError ? Variant.ERROR : isSuccess ? Variant.SUCCESS : Variant.INFO,
				link
			}));
		}));
		return () => {
			unsubFns.forEach((unsub) => unsub());
		};
	}, [
		dispatch,
		safeAddress,
		chain
	]);
};
export default usePendingSafeNotifications;
