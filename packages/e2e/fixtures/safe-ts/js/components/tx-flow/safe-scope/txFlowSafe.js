import { createContext, useContext } from "../../../stubs/react.js";
/** The Safe a scoped tx flow acts on, for the topbar to show locked (the modal renders outside its scope). */
export const TxFlowSafeContext = createContext(undefined);
/** Set only around the tx modal's flow, and reset by the first scope inside it, so only the flow's own scope reports. */
export const TxFlowSafeReporterContext = createContext(undefined);
export const useTxFlowSafe = () => useContext(TxFlowSafeContext);
