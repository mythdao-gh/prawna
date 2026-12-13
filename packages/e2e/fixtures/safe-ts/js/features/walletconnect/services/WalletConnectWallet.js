import { Core } from "../../../stubs/@walletconnect__core.js";
import { WalletKit } from "../../../stubs/@reown__walletkit.js";
import { buildApprovedNamespaces, buildAuthObject, getSdkError } from "../../../stubs/@walletconnect__utils.js";
import uniq from "../../../stubs/lodash.js";
import { IS_PRODUCTION, LS_NAMESPACE, WC_PROJECT_ID } from "../../../config/constants.js";
import { EIP155, SAFE_COMPATIBLE_EVENTS, SAFE_COMPATIBLE_METHODS, SAFE_WALLET_METADATA } from "../public/constants.js";
import { getEip155ChainId, stripEip155Prefix } from "./utils.js";
import { invariant } from "../../../@safe-global/utils/utils/helpers.js";
const SESSION_ADD_EVENT = "session_add";
const SESSION_REJECT_EVENT = "session_reject";
function assertWeb3Wallet(web3Wallet) {
	return invariant(web3Wallet, "WalletConnect not initialized");
}
/**
* An abstraction over the WalletConnect SDK to simplify event subscriptions
* and add workarounds for dapps requesting wrong required chains.
* Should be kept stateless exept for the web3Wallet instance.
*/
class WalletConnectWallet {
	web3Wallet = null;
	/**
	* Initialize WalletConnect wallet SDK
	*/
	async init() {
		if (this.web3Wallet) return;
		const core = new Core({
			projectId: WC_PROJECT_ID,
			logger: IS_PRODUCTION ? undefined : "debug",
			// This isolation ensures wallet connections work independently from dApp connections.
			customStoragePrefix: LS_NAMESPACE + "wc_dapp_"
		});
		const web3wallet = await WalletKit.init({
			core,
			metadata: SAFE_WALLET_METADATA
		});
		this.web3Wallet = web3wallet;
	}
	/**
	* Connect using a wc-URI
	*/
	async connect(uri) {
		assertWeb3Wallet(this.web3Wallet);
		return this.web3Wallet.core.pairing.pair({ uri });
	}
	async chainChanged(topic, chainId) {
		const eipChainId = getEip155ChainId(chainId);
		return this.web3Wallet?.emitSessionEvent({
			topic,
			event: {
				name: "chainChanged",
				data: Number(chainId)
			},
			chainId: eipChainId
		});
	}
	async accountsChanged(topic, chainId, address) {
		const eipChainId = getEip155ChainId(chainId);
		return this.web3Wallet?.emitSessionEvent({
			topic,
			event: {
				name: "accountsChanged",
				data: [address]
			},
			chainId: eipChainId
		});
	}
	getNamespaces(proposal, currentChainId, safeAddress) {
		// As workaround, we pretend to support all the required chains plus the current Safe's chain
		const requiredChains = proposal.params.requiredNamespaces[EIP155]?.chains || [];
		const supportedChainIds = [currentChainId].concat(requiredChains.map(stripEip155Prefix));
		const eip155ChainIds = supportedChainIds.map(getEip155ChainId);
		const eip155Accounts = eip155ChainIds.map((eip155ChainId) => `${eip155ChainId}:${safeAddress}`);
		// Don't include optionalNamespaces methods/events
		const methods = uniq((proposal.params.requiredNamespaces[EIP155]?.methods || []).concat(SAFE_COMPATIBLE_METHODS));
		const events = uniq((proposal.params.requiredNamespaces[EIP155]?.events || []).concat(SAFE_COMPATIBLE_EVENTS));
		return buildApprovedNamespaces({
			proposal: proposal.params,
			supportedNamespaces: { [EIP155]: {
				chains: eip155ChainIds,
				accounts: eip155Accounts,
				methods,
				events
			} }
		});
	}
	async approveSession(proposal, currentChainId, safeAddress, sessionProperties) {
		assertWeb3Wallet(this.web3Wallet);
		const namespaces = this.getNamespaces(proposal, currentChainId, safeAddress);
		// Approve the session proposal
		const session = await this.web3Wallet.approveSession({
			id: proposal.id,
			namespaces,
			sessionProperties
		});
		await this.chainChanged(session.topic, currentChainId);
		// Workaround: WalletConnect doesn't have a session_add event
		// and we want to update our state inside the useWalletConnectSessions hook
		this.web3Wallet?.events.emit(SESSION_ADD_EVENT, session);
		// Return updated session as it may have changed
		return this.getActiveSessions().find(({ topic }) => topic === session.topic) ?? session;
	}
	async updateSession(session, chainId, safeAddress) {
		assertWeb3Wallet(this.web3Wallet);
		const currentEip155ChainIds = session.namespaces[EIP155]?.chains || [];
		const currentEip155Accounts = session.namespaces[EIP155]?.accounts || [];
		const newEip155ChainId = getEip155ChainId(chainId);
		const newEip155Account = `${newEip155ChainId}:${safeAddress}`;
		const isUnsupportedChain = !currentEip155ChainIds.includes(newEip155ChainId);
		const isNewSessionSafe = !currentEip155Accounts.includes(newEip155Account);
		const shouldUpdateNamespaces = isUnsupportedChain || isNewSessionSafe;
		if (shouldUpdateNamespaces) {
			const namespaces = { [EIP155]: {
				...session.namespaces[EIP155],
				chains: isUnsupportedChain ? [newEip155ChainId, ...currentEip155ChainIds] : currentEip155ChainIds,
				accounts: isNewSessionSafe ? [newEip155Account, ...currentEip155Accounts] : currentEip155Accounts
			} };
			await this.web3Wallet.updateSession({
				topic: session.topic,
				namespaces
			});
		}
		// Switch to the new chain
		await this.chainChanged(session.topic, chainId);
		// Switch to the new Safe
		await this.accountsChanged(session.topic, chainId, safeAddress);
	}
	async updateSessions(chainId, safeAddress) {
		// If updating sessions disconnects multiple due to an unsupported chain,
		// we need to wait for the previous session to disconnect before the next
		for (const session of this.getActiveSessions()) {
			await this.updateSession(session, chainId, safeAddress);
		}
	}
	async rejectSession(proposal) {
		assertWeb3Wallet(this.web3Wallet);
		await this.web3Wallet.rejectSession({
			id: proposal.id,
			reason: getSdkError("USER_REJECTED")
		});
		// Workaround: WalletConnect doesn't have a session_reject event
		this.web3Wallet?.events.emit(SESSION_REJECT_EVENT, proposal);
	}
	/**
	* Subscribe to session proposals
	*/
	onSessionPropose(handler) {
		// Subscribe to the session proposal event
		this.web3Wallet?.on("session_proposal", handler);
		// Return the unsubscribe function
		return () => {
			this.web3Wallet?.off("session_proposal", handler);
		};
	}
	/**
	* Subscribe to session proposal rejections
	*/
	onSessionReject(handler) {
		// @ts-expect-error - custom event payload
		this.web3Wallet?.on(SESSION_REJECT_EVENT, handler);
		return () => {
			// @ts-expect-error
			this.web3Wallet?.off(SESSION_REJECT_EVENT, handler);
		};
	}
	/**
	* Subscribe to session add
	*/
	onSessionAdd = (handler) => {
		// @ts-expect-error - custom event payload
		this.web3Wallet?.on(SESSION_ADD_EVENT, handler);
		return () => {
			// @ts-expect-error
			this.web3Wallet?.off(SESSION_ADD_EVENT, handler);
		};
	};
	/**
	* Subscribe to session delete
	*/
	onSessionDelete = (handler) => {
		// @ts-expect-error - custom event payload
		this.web3Wallet?.on("session_delete", handler);
		return () => {
			// @ts-expect-error
			this.web3Wallet?.off("session_delete", handler);
		};
	};
	/**
	* Disconnect a session
	*/
	async disconnectSession(session) {
		assertWeb3Wallet(this.web3Wallet);
		await this.web3Wallet.disconnectSession({
			topic: session.topic,
			reason: getSdkError("USER_DISCONNECTED")
		});
		// Workaround: WalletConnect doesn't emit session_delete event when disconnecting from the wallet side
		// and we want to update the state inside the useWalletConnectSessions hook
		this.web3Wallet.events.emit("session_delete", session);
	}
	/**
	* Get active sessions
	*/
	getActiveSessions() {
		const sessionsMap = this.web3Wallet?.getActiveSessions() || {};
		return Object.values(sessionsMap);
	}
	/**
	* Subscribe to requests
	*/
	onRequest(handler) {
		this.web3Wallet?.on("session_request", handler);
		return () => {
			this.web3Wallet?.off("session_request", handler);
		};
	}
	/**
	* Send a response to a request
	*/
	async sendSessionResponse(topic, response) {
		assertWeb3Wallet(this.web3Wallet);
		return await this.web3Wallet.respondSessionRequest({
			topic,
			response
		});
	}
	/**
	* Subscribe to SiWE requests
	*/
	onSessionAuth(handler) {
		// Subscribe to the session auth event
		this.web3Wallet?.on("session_authenticate", handler);
		// Return the unsubscribe function
		return () => {
			this.web3Wallet?.off("session_authenticate", handler);
		};
	}
	/**
	* Format SiWE message
	*/
	formatAuthMessage(authPayload, chainId, address) {
		assertWeb3Wallet(this.web3Wallet);
		return this.web3Wallet.formatAuthMessage({
			request: authPayload,
			iss: `${getEip155ChainId(chainId)}:${address}`
		});
	}
	async approveSessionAuth(eventId, authPayload, signature, chainId, address) {
		assertWeb3Wallet(this.web3Wallet);
		const auth = buildAuthObject(authPayload, {
			t: "eip1271",
			s: signature
		}, `${getEip155ChainId(chainId)}:${address}`);
		const resp = await this.web3Wallet.approveSessionAuthenticate({
			id: eventId,
			auths: [auth]
		});
		this.web3Wallet?.events.emit(SESSION_ADD_EVENT, resp.session);
	}
	async rejectSessionAuth(eventId) {
		assertWeb3Wallet(this.web3Wallet);
		return this.web3Wallet.rejectSessionAuthenticate({
			id: eventId,
			reason: getSdkError("USER_REJECTED")
		});
	}
}
export default WalletConnectWallet;
