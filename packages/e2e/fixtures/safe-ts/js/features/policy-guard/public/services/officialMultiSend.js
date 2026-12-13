import { sameAddress } from "../../../../@safe-global/utils/utils/addresses.js";
import { getOfficialMultiSendCallOnlyAddresses } from "../../services/firstSetupDefaults.js";
export const isOfficialMultiSendCallOnly = (chainId, address) => getOfficialMultiSendCallOnlyAddresses(chainId).some((official) => sameAddress(official, address));
