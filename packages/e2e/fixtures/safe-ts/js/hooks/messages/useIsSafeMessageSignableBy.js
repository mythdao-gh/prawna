import useIsSafeOwner from "../useIsSafeOwner.js";
const useIsSafeMessageSignableBy = (message, walletAddress) => {
	const isSafeOwner = useIsSafeOwner();
	return isSafeOwner && message.confirmations.every(({ owner }) => owner.value !== walletAddress);
};
export default useIsSafeMessageSignableBy;
