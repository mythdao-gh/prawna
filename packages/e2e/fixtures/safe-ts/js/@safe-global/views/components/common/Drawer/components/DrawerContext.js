import { createContext, useContext } from "../../../../../../stubs/react.js";
export const DrawerContext = createContext(null);
/** `null` outside a Drawer, such as a header rendered on its own in a story. */
export const useDrawerContext = () => useContext(DrawerContext);
