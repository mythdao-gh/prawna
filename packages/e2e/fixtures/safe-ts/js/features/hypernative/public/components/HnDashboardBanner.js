import { withHnFeature } from "../../components/withHnFeature.js";
import { withHnBannerConditions } from "../../components/withHnBannerConditions.js";
import { withHnSignupFlow } from "../../components/withHnSignupFlow.js";
import { BannerType } from "../hooks/useBannerStorage.js";
import { HnDashboardBanner } from "../../components/HnDashboardBanner/HnDashboardBanner.js";
// Export the composed HOC as default for use in Dashboard FirstSteps
// Apply withHnSignupFlow first (inner), then withHnBannerConditions, then withHnFeature (outer)
const HnDashboardBannerWithSignup = withHnSignupFlow(HnDashboardBanner);
const HnDashboardBannerWithConditions = withHnBannerConditions(BannerType.Promo)(HnDashboardBannerWithSignup);
export default withHnFeature(HnDashboardBannerWithConditions);
// Export the composed HOC as default for use in Dashboard FirstSteps
// Apply withHnBannerConditions, then withHnFeature (outer)
export const HnDashboardBannerWithNoBalanceCheck = withHnFeature(withHnBannerConditions(BannerType.NoBalanceCheck)(HnDashboardBannerWithSignup));
