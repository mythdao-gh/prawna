import { useCallback, useState } from "../../stubs/react.js";
const useSafeAppPreviewDrawer = () => {
	const [previewDrawerApp, setPreviewDrawerApp] = useState();
	const [isPreviewDrawerOpen, setIsPreviewDrawerOpen] = useState(false);
	const openPreviewDrawer = useCallback((safeApp) => {
		setPreviewDrawerApp(safeApp);
		setIsPreviewDrawerOpen(true);
	}, []);
	const closePreviewDrawer = useCallback(() => {
		setIsPreviewDrawerOpen(false);
	}, []);
	return {
		isPreviewDrawerOpen,
		previewDrawerApp,
		openPreviewDrawer,
		closePreviewDrawer
	};
};
export default useSafeAppPreviewDrawer;
