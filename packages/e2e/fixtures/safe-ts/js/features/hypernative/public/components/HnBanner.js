import { withHnFeature } from "../../components/withHnFeature.js";
import { withHnBannerConditions } from "../../components/withHnBannerConditions.js";
import { withHnSignupFlow } from "../../components/withHnSignupFlow.js";
import { BannerType } from "../hooks/useBannerStorage.js";
import { HnBannerWithDismissal } from "../../components/HnBanner/HnBannerWithDismissal.js";
// Export the carousel-compatible version
// Export the composed HOC as default for use in Carousel (uses Promo banner type)
// Apply withHnSignupFlow first (inner), then withHnBannerConditions, then withHnFeature (outer)
const HnBannerWithSignupAndDismissal = withHnSignupFlow(HnBannerWithDismissal);
const HnBannerWithConditions = withHnBannerConditions(BannerType.Promo)(HnBannerWithSignupAndDismissal);
export default withHnFeature(HnBannerWithConditions);
// Export version for Settings page (uses Settings banner type, ignores dismissal state)
const HnBannerForSettingsWithConditions = withHnBannerConditions(BannerType.Settings)(HnBannerWithSignupAndDismissal);
export const HnBannerForSettings = withHnFeature(HnBannerForSettingsWithConditions);
