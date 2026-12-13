import useSafeInfo from "./useSafeInfo.js";
const useSafeAddress = () => {
	const { safeAddress } = useSafeInfo();
	return safeAddress;
};
export default useSafeAddress;
