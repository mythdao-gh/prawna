import { useContext, useEffect, useRef } from "../../stubs/react.js";
import { TxModalContext } from "./index.js";
/**
* Whether a tx flow is on screen, as a ref so event subscribers can read it when an event
* arrives instead of resubscribing every time a flow opens or closes.
*/
export const useIsTxFlowOpenRef = () => {
	const { txFlow } = useContext(TxModalContext);
	const isTxFlowOpen = useRef(false);
	// Written after commit, not during render: a render React throws away would otherwise leave
	// the ref claiming a flow is on screen when none is.
	useEffect(() => {
		isTxFlowOpen.current = !!txFlow;
	}, [txFlow]);
	return isTxFlowOpen;
};
