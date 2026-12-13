import { withHnFeature } from "../withHnFeature.js";
import { withHnBannerConditions } from "../withHnBannerConditions.js";
import { withHnSignupFlow } from "../withHnSignupFlow.js";
import { BannerType } from "../../public/hooks/useBannerStorage.js";
import { HnPendingBannerWithDismissal } from "./HnPendingBannerWithDismissal.js";
// Export the composed HOC as default
// Apply withHnSignupFlow first (inner), then withHnBannerConditions, then withHnFeature (outer)
const HnPendingBannerWithSignupAndDismissal = withHnSignupFlow(HnPendingBannerWithDismissal);
const HnPendingBannerWithConditions = withHnBannerConditions(BannerType.Pending)(HnPendingBannerWithSignupAndDismissal);
export default withHnFeature(HnPendingBannerWithConditions);
