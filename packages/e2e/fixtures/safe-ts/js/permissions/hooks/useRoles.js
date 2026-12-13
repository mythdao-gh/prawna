import { useMemo } from "../../stubs/react.js";
import useIsSafeOwner from "../../hooks/useIsSafeOwner.js";
import { useIsWalletProposer } from "../../hooks/useProposers.js";
import { useIsRecoverer } from "../../features/recovery/public/hooks/useIsRecoverer.js";
import { useIsSpendingLimitBeneficiary } from "../../features/spending-limits/public/hooks/useIsOnlySpendingLimitBeneficiary.js";
import useWallet from "../../hooks/wallets/useWallet.js";
import { Role } from "../config.js";
import { useIsNestedSafeOwner } from "../../hooks/useIsNestedSafeOwner.js";
/**
* Hook to get the roles that the current user has based on the Safe and the connected wallet.
* @returns Array with the roles that the current user has.
*/
export const useRoles = () => {
	const wallet = useWallet();
	const isOwner = useIsSafeOwner();
	const isNestedSafeOwner = useIsNestedSafeOwner();
	const isProposer = useIsWalletProposer();
	const isRecoverer = useIsRecoverer();
	const isSpendingLimitBeneficiary = useIsSpendingLimitBeneficiary();
	// Map of roles and whether they are applicable to the current user
	const roleApplicableMap = useMemo(() => ({
		[Role.Owner]: isOwner,
		[Role.NestedOwner]: !!isNestedSafeOwner,
		[Role.Proposer]: !!isProposer,
		[Role.Recoverer]: isRecoverer,
		[Role.SpendingLimitBeneficiary]: isSpendingLimitBeneficiary,
		[Role.Executioner]: !!wallet,
		[Role.NoWalletConnected]: !wallet,
		[Role.ModuleRole]: false
	}), [
		isOwner,
		isNestedSafeOwner,
		isProposer,
		isRecoverer,
		isSpendingLimitBeneficiary,
		wallet
	]);
	const roles = useMemo(() => Object.entries(roleApplicableMap).reduce((acc, [role, isApplicable]) => isApplicable ? [...acc, role] : acc, []), [roleApplicableMap]);
	return roles;
};
