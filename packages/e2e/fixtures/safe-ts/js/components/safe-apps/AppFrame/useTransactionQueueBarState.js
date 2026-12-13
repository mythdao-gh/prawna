import { useCallback, useContext, useEffect, useState } from "../../../stubs/react.js";
import useTxQueue from "../../../hooks/useTxQueue.js";
import { TxModalContext } from "../../tx-flow.js";
const useTransactionQueueBarState = () => {
	const [expanded, setExpanded] = useState(false);
	const [dismissedByUser, setDismissedByUser] = useState(false);
	const { page = { results: [] } } = useTxQueue();
	const { txFlow } = useContext(TxModalContext);
	const dismissQueueBar = useCallback(() => {
		setDismissedByUser(true);
	}, []);
	useEffect(() => {
		if (txFlow) setExpanded(false);
	}, [txFlow]);
	return {
		expanded,
		dismissedByUser,
		setExpanded,
		dismissQueueBar,
		transactions: page
	};
};
export default useTransactionQueueBarState;
