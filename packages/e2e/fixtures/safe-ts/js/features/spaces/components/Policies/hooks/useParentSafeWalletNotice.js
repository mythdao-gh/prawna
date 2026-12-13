import { useCallback, useContext } from "../../../../../stubs/react.js";
import { getSafeDisplayInfo } from "../../../../../@safe-global/views/components/common/AccountRow/utils.js";
import { TxModalContext } from "../../../../../components/tx-flow.js";
import { AppRoutes } from "../../../../../config/routes.js";
import { buildSafeHref } from "../../../utils/safeHref.js";
import { useAddressBookItem } from "../../../../../hooks/useAllAddressBooks.js";
import { useUrlSpaceId } from "../../../../../hooks/useUrlSpaceId.js";
import { useParentSafeWallet } from "./useParentSafeWallet.js";
/** Notice props for the picked account when the connected wallet is its parent Safe; the link closes the flow without the discard prompt. */
export const useParentSafeWalletNotice = (account, copy) => {
	const { setTxFlow } = useContext(TxModalContext);
	const spaceId = useUrlSpaceId();
	const parentSafeAddress = useParentSafeWallet(account?.chainId);
	const parentContact = useAddressBookItem(parentSafeAddress ?? "", account?.chainId);
	const closeWithoutPrompt = useCallback(() => setTxFlow(undefined, undefined, false), [setTxFlow]);
	if (!account || !parentSafeAddress) return undefined;
	return {
		...copy,
		safeName: getSafeDisplayInfo(account.name ?? "", account.address).displayName,
		parentSafeName: getSafeDisplayInfo(parentContact?.name ?? "", parentSafeAddress).displayName,
		settingsHref: buildSafeHref(AppRoutes.settings.setup, account.chain?.shortName, account.address, spaceId),
		onNavigate: closeWithoutPrompt
	};
};
