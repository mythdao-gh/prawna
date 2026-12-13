import { withHnFeature } from "../withHnFeature.js";
import { withHnBannerConditions } from "../withHnBannerConditions.js";
import { withHnSignupFlow } from "../withHnSignupFlow.js";
import { BannerType } from "../../public/hooks/useBannerStorage.js";
import { HnMiniTxBannerWithDismissal } from "./HnMiniTxBannerWithDismissal.js";
// Export the composed HOC as default for use in transaction flows
// Apply withHnSignupFlow first (inner), then withHnBannerConditions, then withHnFeature (outer)
const HnMiniTxBannerWithSignupAndDismissal = withHnSignupFlow(HnMiniTxBannerWithDismissal);
const HnMiniTxBannerWithConditions = withHnBannerConditions(BannerType.Promo)(HnMiniTxBannerWithSignupAndDismissal);
export default withHnFeature(HnMiniTxBannerWithConditions);
