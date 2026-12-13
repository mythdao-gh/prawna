import { selectRecoveryQueues } from "../store/selectors.js";
import useRecovery from "./useRecovery.js";
export function useRecoveryQueue() {
	const [recovery] = useRecovery();
	const queue = recovery && selectRecoveryQueues(recovery);
	return queue ?? [];
}
