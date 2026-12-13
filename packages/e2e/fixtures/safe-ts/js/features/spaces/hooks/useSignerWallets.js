import { useMemo } from "../../../stubs/react.js";
import { useUsersGetWithWalletsV1Query } from "../../../@safe-global/store/gateway/AUTO_GENERATED/users.js";
import useWallet from "../../../hooks/wallets/useWallet.js";
import { useAppSelector } from "../../../store/index.js";
import { isAuthenticated } from "../../../store/authSlice.js";
/** The signed-in user's linked wallets and the connected one: a transaction any of them still has to sign is theirs. */
export const useSignerWallets = () => {
	const isSignedIn = useAppSelector(isAuthenticated);
	const { currentData: user } = useUsersGetWithWalletsV1Query(undefined, { skip: !isSignedIn });
	const connected = useWallet()?.address;
	return useMemo(() => new Set([...(user?.wallets ?? []).map(({ address }) => address), ...connected ? [connected] : []].map((address) => address.toLowerCase())), [user, connected]);
};
