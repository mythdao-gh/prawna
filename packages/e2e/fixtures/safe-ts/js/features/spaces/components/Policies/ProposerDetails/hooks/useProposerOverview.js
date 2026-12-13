import { useAddressBookItem } from "../../../../../../hooks/useAllAddressBooks.js";
import { useChain } from "../../../../../../hooks/useChains.js";
import { AppRoutes } from "../../../../../../config/routes.js";
import { buildSafeHref } from "../../../../utils/safeHref.js";
import { useUrlSpaceId } from "../../../../../../hooks/useUrlSpaceId.js";
/** The grant carries no timestamp, so the drawer cannot say when it was made. */
const NO_TIMESTAMP = "Not available";
/** A proposer is a delegate registration that Safe{Wallet} enforces off-chain. */
const ENFORCED_BY = "Safe{Wallet}";
export const useProposerOverview = ({ policy, proposer }) => {
	const { chainId, address: safeAddress } = policy.safe;
	const grantor = proposer.delegatedBy[0]?.delegator;
	const proposerContact = useAddressBookItem(proposer.proposer, chainId);
	const safeContact = useAddressBookItem(safeAddress, chainId);
	const grantorContact = useAddressBookItem(grantor ?? "", chainId);
	const shortName = useChain(chainId)?.shortName;
	const spaceId = useUrlSpaceId();
	return {
		proposer: {
			address: proposer.proposer,
			name: proposerContact?.name
		},
		appliesTo: {
			address: safeAddress,
			name: safeContact?.name,
			href: buildSafeHref(AppRoutes.settings.setup, shortName, safeAddress, spaceId)
		},
		initiatedBy: {
			address: grantor ?? "",
			name: grantorContact?.name
		},
		chainId,
		lastUpdated: NO_TIMESTAMP,
		enforcedBy: ENFORCED_BY
	};
};
