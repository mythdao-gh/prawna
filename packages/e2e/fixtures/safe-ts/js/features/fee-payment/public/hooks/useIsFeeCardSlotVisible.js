import { useContext } from "../../../../stubs/react.js";
import { TxFlowContext } from "../../../../components/tx-flow/TxFlowProvider.js";
import { useCurrentChain } from "../../../../hooks/useChains.js";
/** Shown on every known chain, except while an execute form (which sets `gasPaymentOption`) owns the fees. */
export const useIsFeeCardSlotVisible = () => {
	const { gasPaymentOption } = useContext(TxFlowContext);
	const chain = useCurrentChain();
	return !!chain && gasPaymentOption === undefined;
};
