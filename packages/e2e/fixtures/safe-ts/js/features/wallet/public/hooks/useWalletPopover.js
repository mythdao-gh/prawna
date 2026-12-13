import { useState } from "../../../../stubs/react.js";
import useWallet from "../../../../hooks/wallets/useWallet.js";
import useConnectWallet from "../../../../components/common/ConnectWallet/useConnectWallet.js";
const useWalletPopover = () => {
	const wallet = useWallet();
	const connectWallet = useConnectWallet();
	const [anchorEl, setAnchorEl] = useState(null);
	const open = Boolean(anchorEl);
	const handleClick = (event) => {
		if (!wallet) {
			connectWallet();
			return;
		}
		setAnchorEl(open ? null : event.currentTarget);
	};
	const handleClose = () => {
		setAnchorEl(null);
	};
	return {
		wallet,
		open,
		anchorEl,
		handleClick,
		handleClose
	};
};
export default useWalletPopover;
