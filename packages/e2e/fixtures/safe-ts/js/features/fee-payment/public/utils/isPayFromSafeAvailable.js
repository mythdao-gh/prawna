import { getGasPaymentOptions } from "../../../../@safe-global/utils/utils/gasPaymentOptions.js";
/** The CGW quotes and relays Safe-pays txs only where the relayer lists `PAY_FROM_SAFE`. */
export const isPayFromSafeAvailable = (chain) => !!chain && getGasPaymentOptions(chain).includes("PAY_FROM_SAFE");
