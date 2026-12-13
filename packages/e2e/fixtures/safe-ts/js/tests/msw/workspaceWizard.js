import { http, HttpResponse } from "../../stubs/msw.js";
import { GATEWAY_URL } from "../../config/gateway.js";
/** `GET /v1/users`: the signed-in user with the given wallets. */
export const userHandler = (id, walletAddresses = []) => http.get(`${GATEWAY_URL}/v1/users`, () => HttpResponse.json({
	id,
	status: 1,
	wallets: walletAddresses.map((address, index) => ({
		id: index + 1,
		address
	}))
}));
/** `GET /v1/spaces`: the Workspaces the user is a member of. */
export const workspacesHandler = (spaces = []) => http.get(`${GATEWAY_URL}/v1/spaces`, () => HttpResponse.json(spaces));
/** `GET /v1/billing/trial-plans`: the trial payment links a new Workspace can start. */
export const trialPlansHandler = (links) => http.get(`${GATEWAY_URL}/v1/billing/trial-plans`, () => HttpResponse.json(links));
/** `POST /v1/spaces/setup`: records each request body in `bodies` and answers with `response`. */
export const createSetupHandler = (bodies, response) => http.post(`${GATEWAY_URL}/v1/spaces/setup`, async ({ request }) => {
	bodies.push(await request.json());
	return HttpResponse.json(response, { status: 201 });
});
