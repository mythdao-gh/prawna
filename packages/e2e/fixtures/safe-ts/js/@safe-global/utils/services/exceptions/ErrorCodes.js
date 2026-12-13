/**
* When creating a new error type, please try to group them semantically
* with the existing errors in the same hundred. For example, if it's
* related to fetching data from the backend, add it to the 6xx errors.
* This is not a hard requirement, just a useful convention.
*/
var ErrorCodes = /* @__PURE__ */ function(ErrorCodes) {
	ErrorCodes["___0"] = "0: No such error code";
	ErrorCodes["_100"] = "100: Invalid input in the address field";
	ErrorCodes["_101"] = "101: Failed to resolve the address";
	ErrorCodes["_103"] = "103: Error creating a SafeTransaction";
	ErrorCodes["_104"] = "104: Invalid chain short name in the URL";
	ErrorCodes["_105"] = "105: Error connecting to the blockchain";
	ErrorCodes["_106"] = "106: Failed to get connected wallet";
	ErrorCodes["_107"] = "107: Error connecting to the wallet";
	ErrorCodes["_108"] = "108: Error disconnecting the wallet";
	ErrorCodes["_109"] = "109: Error signing out";
	ErrorCodes["_110"] = "110: Failed to copy to clipboard";
	ErrorCodes["_200"] = "200: Tenderly simulation failed";
	ErrorCodes["_201"] = "201: Blockaid scan failed";
	ErrorCodes["_400"] = "400: Error requesting browser notification permissions";
	ErrorCodes["_401"] = "401: Error tracking push notifications";
	ErrorCodes["_600"] = "600: Error fetching Safe info";
	ErrorCodes["_601"] = "601: Error fetching balances";
	ErrorCodes["_602"] = "602: Error fetching history txs";
	ErrorCodes["_603"] = "603: Error fetching queued txs";
	ErrorCodes["_604"] = "604: Error fetching collectibles";
	ErrorCodes["_607"] = "607: Error fetching available currencies";
	ErrorCodes["_608"] = "608: Error fetching messages";
	ErrorCodes["_609"] = "609: Failed to retrieve SpendingLimits module information";
	ErrorCodes["_610"] = "610: Error fetching safes by owner";
	ErrorCodes["_611"] = "611: Error fetching gasPrice";
	ErrorCodes["_612"] = "612: Error estimating gas";
	ErrorCodes["_613"] = "613: Error fetching Safe message by message hash";
	ErrorCodes["_616"] = "616: Failed to retrieve recommended nonce";
	ErrorCodes["_619"] = "619: Error fetching data from master-copies";
	ErrorCodes["_620"] = "620: Error loading chains";
	ErrorCodes["_621"] = "621: Error checking modules for known vulnerabilities";
	ErrorCodes["_622"] = "622: CGW rejected our request as unprocessable";
	ErrorCodes["_623"] = "623: Error fetching transaction receipt";
	ErrorCodes["_630"] = "630: Error fetching remaining daily relays";
	ErrorCodes["_631"] = "631: Transaction failed to be relayed";
	ErrorCodes["_632"] = "632: Error fetching relay task status";
	ErrorCodes["_633"] = "633: Notification (un-)registration failed";
	ErrorCodes["_640"] = "640: Error signing in with Ethereum";
	ErrorCodes["_650"] = "650: Error syncing counterfactual safes with backend";
	ErrorCodes["_651"] = "651: Error adding a Safe to a Workspace";
	ErrorCodes["_652"] = "652: Error requesting a Safenet check";
	ErrorCodes["_653"] = "653: Error reading the Safe guards";
	ErrorCodes["_654"] = "654: Error loading the Safe guard reader";
	ErrorCodes["_655"] = "655: Error saving an allowlist configuration request";
	ErrorCodes["_656"] = "656: Error simulating the policy guard check";
	ErrorCodes["_657"] = "657: Error reading the policy guard delay";
	ErrorCodes["_658"] = "658: Error loading the policy guard delay reader";
	ErrorCodes["_660"] = "660: Error fetching the Pay from Safe gas tokens";
	ErrorCodes["_661"] = "661: Error discarding an allowlist configuration request";
	ErrorCodes["_700"] = "700: Failed to read from local/session storage";
	ErrorCodes["_701"] = "701: Failed to write to local/session storage";
	ErrorCodes["_702"] = "702: Failed to remove from local/session storage";
	ErrorCodes["_703"] = "703: Error importing an address book";
	ErrorCodes["_704"] = "704: Error importing global data";
	ErrorCodes["_705"] = "705: Failed to read from IndexedDB";
	ErrorCodes["_706"] = "706: Failed to write to IndexedDB";
	ErrorCodes["_707"] = "707: Error requesting clipboard permissions";
	ErrorCodes["_708"] = "708: Failed to read clipboard";
	ErrorCodes["_800"] = "800: Safe creation tx failed";
	ErrorCodes["_801"] = "801: Failed to send a tx with a spending limit";
	ErrorCodes["_804"] = "804: Error executing a transaction";
	ErrorCodes["_805"] = "805: Error proposing or confirming a transaction";
	// Retired: both reported a failed `createRemoveModuleTx`/`createRemoveGuardTx`,
	// which SafeTxProvider already reports as _103 — so one failure produced two
	// events, and these two typed it as an off-chain action rather than the tx
	// creation it was. Kept so the numbers are never reused, which would give
	// historical 806/807 data a second, unrelated meaning.
	ErrorCodes["_806"] = "806: Failed to remove module (retired, see _103)";
	ErrorCodes["_807"] = "807: Failed to remove guard (retired, see _103)";
	ErrorCodes["_808"] = "808: Failed to get transaction origin";
	ErrorCodes["_809"] = "809: Failed decoding transaction";
	ErrorCodes["_810"] = "810: Error executing a recovery proposal transaction";
	ErrorCodes["_811"] = "811: Error decoding a recovery proposal transaction";
	ErrorCodes["_812"] = "812: Failed to recover";
	ErrorCodes["_813"] = "813: Failed to cancel recovery";
	ErrorCodes["_814"] = "814: Failed to speed up transaction";
	ErrorCodes["_815"] = "815: Error executing a transaction through a role";
	ErrorCodes["_816"] = "816: Error computing replay Safe creation data";
	ErrorCodes["_817"] = "817: Error sending a transaction through nested Safe provider";
	ErrorCodes["_818"] = "818: Error validating transaction data";
	ErrorCodes["_819"] = "819: Error adding a transaction to the batch";
	ErrorCodes["_820"] = "820: Error signing or submitting delegation";
	ErrorCodes["_821"] = "821: Untrusted gas-fee refundReceiver returned by CGW";
	ErrorCodes["_822"] = "822: Safe SDK singleton used while a SafeScope is active";
	ErrorCodes["_823"] = "823: Error deleting a Workspace note";
	ErrorCodes["_824"] = "824: Workspace refused a transaction note, proposing without it";
	ErrorCodes["_825"] = "825: Error loading Workspace notes";
	ErrorCodes["_900"] = "900: Error loading Safe App";
	ErrorCodes["_901"] = "901: Error processing Safe Apps SDK request";
	ErrorCodes["_902"] = "902: Error loading Safe Apps list";
	ErrorCodes["_903"] = "903: Error loading Safe App manifest";
	ErrorCodes["_905"] = "905: Third party cookies are disabled";
	ErrorCodes["_906"] = "906: Error loading feature";
	return ErrorCodes;
}(ErrorCodes || {});
export default ErrorCodes;
