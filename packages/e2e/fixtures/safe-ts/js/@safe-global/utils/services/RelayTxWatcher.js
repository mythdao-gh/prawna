/**
* Relay task status codes returned by the CGW proxy.
*
*/
export let RelayStatus = /* @__PURE__ */ function(RelayStatus) {
	/** Task is queued, not yet submitted to chain */
	RelayStatus[RelayStatus["Pending"] = 100] = "Pending";
	/** Task has been submitted to chain, awaiting confirmation */
	RelayStatus[RelayStatus["Submitted"] = 110] = "Submitted";
	/** Task successfully included on-chain */
	RelayStatus[RelayStatus["Included"] = 200] = "Included";
	/** Task rejected (not submitted to chain) */
	RelayStatus[RelayStatus["Rejected"] = 400] = "Rejected";
	/** Task was included but reverted on-chain */
	RelayStatus[RelayStatus["Reverted"] = 500] = "Reverted";
	return RelayStatus;
}({});
const WAIT_FOR_RELAY_TIMEOUT = 3 * 6e4;
const POLL_INTERVAL = 5e3;
export const TIMEOUT_ERROR_CODE = "TIMEOUT";
/**
* Returns the CGW proxy URL for fetching relay task status.
*/
const getTaskTrackingUrl = (baseUrl, chainId, taskId) => `${baseUrl}/v1/chains/${chainId}/relay/status/${taskId}`;
/**
* Helper to check if a relay status is a terminal (final) state.
*/
export const isTerminalRelayStatus = (status) => {
	return status === RelayStatus.Included || status === RelayStatus.Rejected || status === RelayStatus.Reverted;
};
/**
* Fetches the status of a relay transaction via the CGW proxy.
*
* @param baseUrl - CGW base URL
* @param chainId - Chain ID where the relay transaction was submitted
* @param taskId - The task ID
* @returns Promise with the relay task status or undefined if error
*/
export const getRelayTxStatus = async (baseUrl, chainId, taskId) => {
	const url = getTaskTrackingUrl(baseUrl, chainId, taskId);
	try {
		const response = await fetch(url);
		if (response.ok) {
			return response.json();
		}
		const data = await response.json().catch(() => ({}));
		throw new Error(`${response.status} - ${response.statusText}: ${data?.message ?? "Unknown error"}`);
	} catch (error) {
		console.error("Error fetching relay status:", error);
		return undefined;
	}
};
/**
* Singleton class for watching relay transactions via the CGW proxy.
*
* Offers methods to:
* - {@linkplain watchTaskId} to watch a relay task until completion
* - {@linkplain stopWatchingTaskId} to stop an active watcher for a task
*/
export class RelayTxWatcher {
	static INSTANCE;
	timers = {};
	startTimes = {};
	constructor() {}
	static getInstance() {
		if (!RelayTxWatcher.INSTANCE) {
			RelayTxWatcher.INSTANCE = new RelayTxWatcher();
		}
		return RelayTxWatcher.INSTANCE;
	}
	/**
	* Watches a relay task and polls the CGW proxy for status updates.
	* The promise resolves when the task is successful and returns the task status (including receipt).
	* The promise rejects if the task fails, is rejected, or times out.
	*
	* @param taskId - The task ID to watch
	* @param chainId - Chain ID where the relay transaction was submitted
	* @param baseUrl - CGW base URL
	* @param onUpdate - Optional callback that receives status updates
	* @returns Promise that resolves with RelayTaskStatus when task completes successfully
	*/
	watchTaskId(taskId, chainId, baseUrl, { onUpdate, onNextPoll }) {
		return new Promise((resolve, reject) => {
			this.startTimes[taskId] = Date.now();
			const poll = async () => {
				// Check for timeout
				if (Date.now() - this.startTimes[taskId] > WAIT_FOR_RELAY_TIMEOUT) {
					this.stopWatchingTaskId(taskId);
					reject(new Error("Relay transaction timeout", { cause: TIMEOUT_ERROR_CODE }));
					return;
				}
				const response = await getRelayTxStatus(baseUrl, chainId, taskId);
				if (!response) {
					// Retry on error
					this.timers[taskId] = setTimeout(poll, POLL_INTERVAL);
					onNextPoll?.();
					return;
				}
				onUpdate?.(response);
				// Check if the task is in a terminal state
				switch (response.status) {
					case RelayStatus.Included:
						// Transaction included on-chain successfully
						if (response.receipt?.transactionHash) {
							this.stopWatchingTaskId(taskId);
							resolve(response);
							return;
						}
						// Keep polling until we have the receipt (should not happen for status 200, but be safe)
						break;
					case RelayStatus.Reverted:
						// Transaction was included but reverted
						this.stopWatchingTaskId(taskId);
						reject(new Error("Relay transaction reverted on-chain"));
						return;
					case RelayStatus.Rejected:
						// Transaction was rejected (not submitted)
						this.stopWatchingTaskId(taskId);
						reject(new Error("Relay transaction was rejected by relay provider"));
						return;
					case RelayStatus.Pending:
					case RelayStatus.Submitted:
 // Still processing, keep polling
					break;
					default:
 // Unknown status, keep polling
					break;
				}
				// Schedule next poll
				this.timers[taskId] = setTimeout(poll, POLL_INTERVAL);
			};
			// Start polling
			poll();
		});
	}
	/**
	* Stops an active watcher for the given task ID
	*/
	stopWatchingTaskId(taskId) {
		const timer = this.timers[taskId];
		if (timer) {
			clearTimeout(timer);
			delete this.timers[taskId];
			delete this.startTimes[taskId];
		}
	}
}
