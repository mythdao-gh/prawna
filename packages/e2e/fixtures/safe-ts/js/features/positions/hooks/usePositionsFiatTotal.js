import usePositions from "./usePositions.js";
import { calculatePositionsFiatTotal } from "../../../@safe-global/utils/features/positions/index.js";
const usePositionsFiatTotal = () => {
	const { data: protocols } = usePositions();
	return calculatePositionsFiatTotal(protocols);
};
export default usePositionsFiatTotal;
