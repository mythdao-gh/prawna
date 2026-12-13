import { useRouter } from "../../../../../stubs/next.js";
const resolveItem = (item, pathname, options) => ({
	icon: item.icon,
	label: item.label,
	href: item.href,
	badge: item.badge,
	isActive: options.isItemActive?.(item, pathname) ?? pathname === item.href,
	disabled: options.isItemDisabled?.(item) ?? false,
	link: options.getLink(item)
});
export const useResolvedSidebarNav = (mainNavConfig, setupGroupConfig, options) => {
	const { pathname } = useRouter();
	return {
		mainNavItems: mainNavConfig.map((item) => resolveItem(item, pathname, options)),
		setupGroup: {
			label: setupGroupConfig.label,
			items: setupGroupConfig.items.map((item) => resolveItem(item, pathname, options))
		}
	};
};
