import { SENTINEL_ADDRESS } from "../../../@safe-global/utils/utils/constants.js";
import { getMultiSendCallOnlyDeployments } from "../../../stubs/@safe-global__safe-deployments.js";
import { hasMatchingDeployment, TRUSTED_DEPLOYMENT_VERSIONS } from "../../../@safe-global/utils/services/contracts/deployments.js";
import { toBeHex } from "../../../stubs/ethers.js";
import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
import { isMultiSendCalldata } from "../../../utils/transaction-calldata.js";
import { decodeMultiSendData } from "../../../stubs/@safe-global__protocol-kit.js";
import { multicall } from "../../../@safe-global/utils/utils/multicall/index.js";
export const MAX_RECOVERER_PAGE_SIZE = 100;
export function _isMaliciousRecovery({ chainId, safeAddress, transaction }) {
	const isMultiSend = isMultiSendCalldata(transaction.data);
	const transactions = isMultiSend ? decodeMultiSendData(transaction.data) : [transaction];
	if (!isMultiSend) {
		// Calling the Safe itself
		return !sameAddress(transaction.to, safeAddress);
	}
	const isOfficialMultiSend = hasMatchingDeployment(getMultiSendCallOnlyDeployments, transaction.to, chainId, TRUSTED_DEPLOYMENT_VERSIONS);
	return !isOfficialMultiSend || transactions.some((tx) => !sameAddress(tx.to, safeAddress));
}
export const _getRecoveryQueueItemTimestamps = async ({ delayModifier, transactionAdded, delay, expiry }) => {
	const timestamp = BigInt(await delayModifier.txCreatedAt(transactionAdded.args.queueNonce));
	const validFrom = timestamp + delay;
	const expiresAt = expiry === BigInt(0) ? null : (validFrom + expiry) * BigInt(1e3);
	return {
		timestamp: timestamp * BigInt(1e3),
		validFrom: validFrom * BigInt(1e3),
		expiresAt
	};
};
// Infura caps eth_getLogs at 10k blocks; the window halves on rejection for stricter RPCs
const LOG_WINDOW_BLOCKS = 1e4;
const MIN_LOG_WINDOW_BLOCKS = 1e3;
// Recently queued txs are the common case: walk back this many windows before bisecting
const RECENT_WINDOWS = 3;
// Past any reorg on record (deepest ever 7 blocks, 1 since the Merge). A log shallower than this
// can still be replaced, and the cached arguments would then make executeNextTx revert.
const REORG_DEPTH_BLOCKS = 12;
export const _addedTransactionsCache = new Map();
const getCacheKey = (chainId, delayModifierAddress, nonce) => `${chainId}:${delayModifierAddress.toLowerCase()}:${nonce}`;
/**
* Reads TransactionAdded logs one window at a time. The window halves whenever the RPC rejects the
* range, and stays narrowed afterwards, so a node with a lower cap than our default still works.
*/
const createLogWindowReader = (delayModifier, topics) => {
	let windowSize = LOG_WINDOW_BLOCKS;
	const narrow = () => {
		if (windowSize <= MIN_LOG_WINDOW_BLOCKS) {
			return false;
		}
		windowSize = Math.floor(windowSize / 2);
		return true;
	};
	const read = async (fromBlock, toBlock) => delayModifier.queryFilter(topics, fromBlock, toBlock);
	return {
		/** Reads the window ending at `toBlock`, not reaching below `floor`. */
		async readDownFrom(toBlock, floor) {
			while (true) {
				const fromBlock = Math.max(toBlock - windowSize + 1, floor);
				try {
					return {
						events: await read(fromBlock, toBlock),
						reached: fromBlock
					};
				} catch (error) {
					if (!narrow()) throw error;
				}
			}
		},
		/** Reads the window starting at `fromBlock`, not reaching above `ceiling`. */
		async readUpFrom(fromBlock, ceiling) {
			while (true) {
				const toBlock = Math.min(fromBlock + windowSize - 1, ceiling);
				try {
					return {
						events: await read(fromBlock, toBlock),
						reached: toBlock
					};
				} catch (error) {
					if (!narrow()) throw error;
				}
			}
		}
	};
};
/** The common case: a recently queued tx sits within a few windows of the chain head. */
const scanRecentBlocks = async (reader, latestBlock, isDone) => {
	const events = [];
	let toBlock = latestBlock;
	for (let window = 0; window < RECENT_WINDOWS && toBlock >= 0 && !isDone(events); window++) {
		const read = await reader.readDownFrom(toBlock, 0);
		events.push(...read.events);
		toBlock = read.reached - 1;
	}
	return {
		events,
		oldestUnscanned: toBlock
	};
};
/** Anything older: scan forward from where it was queued rather than everything in between. */
const scanFrom = async (reader, fromBlock, toBlock, isDone) => {
	const events = [];
	let nextBlock = fromBlock;
	while (nextBlock <= toBlock && !isDone(events)) {
		const read = await reader.readUpFrom(nextBlock, toBlock);
		events.push(...read.events);
		nextBlock = read.reached + 1;
	}
	return events;
};
/** First block mined at or after `timestamp`, found by bisecting [0, upperBound]. */
const findBlockAtTimestamp = async (provider, timestamp, upperBound) => {
	let low = 0;
	let high = upperBound;
	while (low < high) {
		const mid = Math.floor((low + high) / 2);
		const block = await provider.getBlock(mid);
		if (!block) {
			throw new Error(`Could not fetch block ${mid}`);
		}
		if (block.timestamp < timestamp) {
			low = mid + 1;
		} else {
			high = mid;
		}
	}
	return low;
};
/** Block the given nonce was queued in. Every missing event was emitted at or after it. */
const findQueuedBlock = async ({ delayModifier, provider }, nonce, upperBound) => {
	const createdAt = await delayModifier.txCreatedAt(nonce);
	if (createdAt === BigInt(0)) {
		throw new Error(`Could not determine when recovery ${nonce} was queued`);
	}
	return findBlockAtTimestamp(provider, Number(createdAt), upperBound);
};
const findAddedTransactions = async (context, topics, missingNonces, latestBlock) => {
	const reader = createLogWindowReader(context.delayModifier, topics);
	const isDone = (events) => events.length >= missingNonces.length;
	const recent = await scanRecentBlocks(reader, latestBlock, isDone);
	if (isDone(recent.events) || recent.oldestUnscanned < 0) {
		return recent.events;
	}
	const queuedAt = await findQueuedBlock(context, missingNonces[0], recent.oldestUnscanned);
	const older = await scanFrom(reader, queuedAt, recent.oldestUnscanned, isDone);
	return [...recent.events, ...older];
};
const splitCachedNonces = ({ chainId, delayModifierAddress }, { txNonce, queueNonce }) => {
	const cached = [];
	const missing = [];
	for (let nonce = txNonce; nonce < queueNonce; nonce++) {
		const event = _addedTransactionsCache.get(getCacheKey(chainId, delayModifierAddress, nonce));
		if (event) {
			cached.push(event);
		} else {
			missing.push(nonce);
		}
	}
	return {
		cached,
		missing
	};
};
const cacheSettledEvents = ({ chainId, delayModifierAddress }, events, latestBlock) => {
	for (const event of events) {
		if (!event.removed && latestBlock - event.blockNumber >= REORG_DEPTH_BLOCKS) {
			_addedTransactionsCache.set(getCacheKey(chainId, delayModifierAddress, event.args.queueNonce), event);
		}
	}
};
/** Topic filter for TransactionAdded, narrowed to the nonces we still need. */
const getAddedTransactionTopics = async (delayModifier, nonces) => {
	const filter = delayModifier.filters.TransactionAdded();
	const topics = await filter.getTopicFilter();
	topics[1] = nonces.map((nonce) => toBeHex(nonce, 32));
	return topics;
};
const queryAddedTransactions = async (context, config) => {
	if (config.queueNonce === config.txNonce) {
		// There are no queued txs
		return [];
	}
	const { cached, missing } = splitCachedNonces(context, config);
	if (missing.length === 0) {
		return cached;
	}
	const topics = await getAddedTransactionTopics(context.delayModifier, missing);
	const latestBlock = await context.provider.getBlockNumber();
	const found = await findAddedTransactions(context, topics, missing, latestBlock);
	cacheSettledEvents(context, found, latestBlock);
	return [...cached, ...found];
};
const getRecoveryQueueItem = async ({ delayModifier, transactionAdded, delay, expiry, provider, chainId, safeAddress }) => {
	const [timestamps, receipt] = await Promise.all([_getRecoveryQueueItemTimestamps({
		delayModifier,
		transactionAdded,
		delay,
		expiry
	}), provider.getTransactionReceipt(transactionAdded.transactionHash)]);
	const isMalicious = _isMaliciousRecovery({
		chainId,
		safeAddress,
		transaction: transactionAdded.args
	});
	if (!receipt) {
		throw new Error(`Could not fetch transaction receipt for ${transactionAdded.transactionHash}`);
	}
	return {
		...transactionAdded,
		...timestamps,
		isMalicious,
		executor: receipt.from
	};
};
/** Reads the Delay Modifier's configuration and nonces in a single multicall. */
const readDelayModifierConfig = async ({ delayModifier, delayModifierAddress, provider }) => {
	const abi = delayModifier.interface;
	const call = (data) => ({
		to: delayModifierAddress,
		data
	});
	const [modules, expiry, delay, txNonce, queueNonce] = await multicall(provider, [
		call(abi.encodeFunctionData("getModulesPaginated", [SENTINEL_ADDRESS, MAX_RECOVERER_PAGE_SIZE])),
		call(abi.encodeFunctionData("txExpiration")),
		call(abi.encodeFunctionData("txCooldown")),
		call(abi.encodeFunctionData("txNonce")),
		call(abi.encodeFunctionData("queueNonce"))
	]);
	const [recoverers] = abi.decodeFunctionResult("getModulesPaginated", modules.returnData);
	return {
		recoverers,
		expiry: BigInt(expiry.returnData),
		delay: BigInt(delay.returnData),
		txNonce: BigInt(txNonce.returnData),
		queueNonce: BigInt(queueNonce.returnData)
	};
};
export const _getRecoveryStateItem = async ({ delayModifier, safeAddress, provider, chainId }) => {
	const context = {
		delayModifier,
		delayModifierAddress: await delayModifier.getAddress(),
		provider,
		chainId
	};
	const config = await readDelayModifierConfig(context);
	const transactionsAdded = await queryAddedTransactions(context, config);
	const queue = await Promise.all(transactionsAdded.map((transactionAdded) => getRecoveryQueueItem({
		delayModifier,
		transactionAdded,
		delay: config.delay,
		expiry: config.expiry,
		provider,
		chainId,
		safeAddress
	})));
	return {
		...config,
		address: context.delayModifierAddress,
		queue: queue.filter((item) => !item.removed)
	};
};
export function getRecoveryState({ delayModifiers, ...query }) {
	return Promise.all(delayModifiers.map((delayModifier) => _getRecoveryStateItem({
		delayModifier,
		...query
	})));
}
