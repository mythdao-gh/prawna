import { id } from "../../../stubs/ethers.js";
import { sameAddress } from "../../../@safe-global/utils/utils/addresses.js";
import { RHINESTONE_INTENT_EXECUTOR } from "../public/constants.js";
const INTENT_EXECUTED_TOPIC = id("IntentExecuted(uint256,bytes32)");
export const isRelayedByRhinestone = (receipt) => receipt.logs.some((log) => sameAddress(log.address, RHINESTONE_INTENT_EXECUTOR) && log.topics[0] === INTENT_EXECUTED_TOPIC);
