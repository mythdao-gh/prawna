import { useCallback } from "../../../stubs/react.js";
import { useDelegatesDeleteDelegateV2Mutation, useDelegatesDeleteDelegateV3Mutation, useDelegatesPostDelegateV2Mutation, useDelegatesPostDelegateV3Mutation } from "../../store/gateway/AUTO_GENERATED/delegates.js";
import { FEATURES, hasFeature } from "../utils/chains.js";
/** Delegate create/delete against the queue service (v3) on chains with `QUEUE_SERVICE`, the transaction service (v2) otherwise. */
export const useDelegateMutations = () => {
	const [addDelegateV2] = useDelegatesPostDelegateV2Mutation();
	const [addDelegateV3] = useDelegatesPostDelegateV3Mutation();
	const [deleteDelegateV2] = useDelegatesDeleteDelegateV2Mutation();
	const [deleteDelegateV3] = useDelegatesDeleteDelegateV3Mutation();
	const addDelegate = useCallback(({ chain, createDelegateDto }) => {
		const arg = {
			chainId: chain.chainId,
			createDelegateDto
		};
		return (hasFeature(chain, FEATURES.QUEUE_SERVICE) ? addDelegateV3(arg) : addDelegateV2(arg)).unwrap();
	}, [addDelegateV2, addDelegateV3]);
	const deleteDelegate = useCallback(({ chain, delegateAddress, deleteDelegateDto }) => {
		const { chainId } = chain;
		return (hasFeature(chain, FEATURES.QUEUE_SERVICE) ? deleteDelegateV3({
			chainId,
			delegateAddress,
			deleteDelegateV3Dto: deleteDelegateDto
		}) : deleteDelegateV2({
			chainId,
			delegateAddress,
			deleteDelegateV2Dto: deleteDelegateDto
		})).unwrap();
	}, [deleteDelegateV2, deleteDelegateV3]);
	return {
		addDelegate,
		deleteDelegate
	};
};
