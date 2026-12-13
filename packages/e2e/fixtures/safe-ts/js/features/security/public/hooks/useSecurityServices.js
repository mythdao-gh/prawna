import { useHasFeature } from "../../../../hooks/useChains.js";
import { FEATURES } from "../../../../@safe-global/utils/utils/chains.js";
import { securityServices } from "../services/securityServices.js";
/** The Security Hub services, or undefined while the chain has the Security Hub flag off. */
export const useSecurityServices = () => useHasFeature(FEATURES.SECURITY_HUB) === true ? securityServices : undefined;
