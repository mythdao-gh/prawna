import { SafeSidebarVariant } from "./SafeSidebarVariant/SafeSidebarVariant.js";
import { SafeSidebarContent } from "./SafeSidebarContent/SafeSidebarContent.js";
import { SpacesSidebarVariant } from "./SpacesSidebarVariant/SpacesSidebarVariant.js";
import { SpacesSidebarContent } from "./SpacesSidebarContent/SpacesSidebarContent.js";
const variantMap = {
	safe: SafeSidebarContent,
	spaces: SpacesSidebarContent
};
export const getSidebarVariant = (type) => variantMap[type];
export { SafeSidebarVariant, SafeSidebarContent, SpacesSidebarVariant, SpacesSidebarContent };
