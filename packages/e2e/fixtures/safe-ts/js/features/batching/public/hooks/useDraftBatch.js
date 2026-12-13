import { useCallback } from "../../../../stubs/react.js";
import { useAppDispatch, useAppSelector } from "../../../../store/index.js";
import useChainId from "../../../../hooks/useChainId.js";
import useSafeAddress from "../../../../hooks/useSafeAddress.js";
import { selectBatchBySafe, addTx, removeTx } from "../store/batchSlice.js";
import { BATCH_EVENTS } from "../../../../services/analytics/events/batching.js";
import { trackEvent } from "../../../../services/analytics/index.js";
import { txDispatch, TxEvent } from "../../../../services/tx/txEvents.js";
import { shallowEqual } from "../../../../stubs/react-redux.js";
import { isMultiSendCalldata } from "../../../../utils/transaction-calldata.js";
import { decodeMultiSendData } from "../../../../stubs/@safe-global__protocol-kit.js";
import { OperationType } from "../../../../stubs/@safe-global__types-kit.js";
const getCallOnlyTxs = (safeTx) => {
	const { to, value, data } = safeTx.data;
	if (isMultiSendCalldata(data)) {
		return decodeMultiSendData(data).map((tx) => ({
			...tx,
			operation: OperationType.Call
		}));
	}
	return [{
		to,
		value,
		data,
		operation: OperationType.Call
	}];
};
export const useUpdateBatch = () => {
	const chainId = useChainId();
	const safeAddress = useSafeAddress();
	const dispatch = useAppDispatch();
	const onAdd = useCallback(async (safeTx, txType) => {
		getCallOnlyTxs(safeTx).forEach((txData) => {
			dispatch(addTx({
				chainId,
				safeAddress,
				txData
			}));
		});
		txDispatch(TxEvent.BATCH_ADD, { nonce: safeTx.data.nonce });
		trackEvent({
			...BATCH_EVENTS.BATCH_TX_APPENDED,
			label: txType
		});
	}, [
		dispatch,
		chainId,
		safeAddress
	]);
	const onDelete = useCallback((id) => {
		dispatch(removeTx({
			chainId,
			safeAddress,
			id
		}));
	}, [
		dispatch,
		chainId,
		safeAddress
	]);
	return [onAdd, onDelete];
};
export const useDraftBatch = () => {
	const chainId = useChainId();
	const safeAddress = useSafeAddress();
	const batch = useAppSelector((state) => selectBatchBySafe(state, chainId, safeAddress), shallowEqual);
	return batch;
};
