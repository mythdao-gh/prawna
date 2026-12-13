import { StatusGroup } from "../../../@safe-global/utils/features/safe-shield/types/index.js";
import isEmpty from "../../../stubs/lodash.js";
/**
* Whether the threat analysis has results for the threat card: findings, or the failure of the check.
* Balance changes and custom checks have cards of their own.
*/
export const hasThreatCardResults = (threatResults) => !isEmpty(threatResults?.THREAT) || !isEmpty(threatResults?.[StatusGroup.COMMON]);
