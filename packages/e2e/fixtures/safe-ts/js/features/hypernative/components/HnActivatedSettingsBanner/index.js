import { withHnFeature } from "../withHnFeature.js";
import { withGuardCheck } from "../HnSecurityReportBtn/withGuardCheck.js";
import { withOwnerCheck } from "../HnSecurityReportBtn/withOwnerCheck.js";
import { HnActivatedSettingsBanner } from "../../../../@safe-global/views/features.js";
// Export the original pure component for tests and stories
// Export version for Settings page (only shows when guard is active and user is owner)
// Apply withOwnerCheck first (inner, cheaper check), then withGuardCheck, then withHnFeature (outer)
const HnActivatedSettingsBannerWithOwnerCheck = withOwnerCheck(HnActivatedSettingsBanner);
const HnActivatedSettingsBannerWithGuardCheck = withGuardCheck(HnActivatedSettingsBannerWithOwnerCheck);
export const HnActivatedBannerForSettings = withHnFeature(HnActivatedSettingsBannerWithGuardCheck);
