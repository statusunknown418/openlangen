import { createPublicApiHandler } from "@openlangen/api/public";
import { expect, it } from "vitest";
import {
	addTestMember,
	createSignedInUser,
	createTestApiKey,
	getTestAuth,
	getTestDb,
	requestAuth,
	requestRpc,
} from "../../src";

it("only grants workspace admins a named key with the chosen scope and permanent creator attribution", async () => {
	const { workspace, headers: owner } = await createSignedInUser();
	const member = await addTestMember(workspace.id, "member");
	const memberList = await requestAuth(`/api-key/list?configId=workspace&organizationId=${workspace.id}`, {
		method: "GET",
		headers: member.headers,
	});
	expect(memberList.status).toBe(403);
	const denied = await requestRpc(
		"apiKeys/create",
		{ workspaceId: workspace.id, name: "CRM", access: "read" },
		member.headers
	);
	expect(denied.status).toBe(403);
	expect(await denied.json()).toMatchObject({ json: { code: "FORBIDDEN" } });
	expect(await getTestDb().query.apikey.findMany({ where: { referenceId: workspace.id } })).toEqual([]);

	const admin = await addTestMember(workspace.id, "admin");
	const { id, secret } = await createTestApiKey({ workspace, headers: admin.headers, access: "read_and_move" });
	const row = await getTestDb().query.apikey.findFirst({ where: { id } });
	expect(row?.referenceId).toBe(workspace.id);
	expect(row?.key).not.toBe(secret);
	expect(JSON.parse(row?.permissions ?? "null")).toEqual({ deal: ["read", "update"] });
	expect(JSON.parse(row?.metadata ?? "null")).toMatchObject({ createdByMemberId: admin.member.id });

	const listed = await requestAuth(`/api-key/list?configId=workspace&organizationId=${workspace.id}`, {
		method: "GET",
		headers: owner,
	});
	expect(listed.status).toBe(200);
	const list = await listed.text();
	expect(list).toContain(id);
	const removed = await requestAuth("/organization/remove-member", {
		headers: owner,
		body: { organizationId: workspace.id, memberIdOrEmail: admin.member.id },
	});
	expect(removed.status).toBe(200);
	const handle = createPublicApiHandler({ auth: getTestAuth(), db: getTestDb() });
	const response = await handle(new Request("http://localhost/api/v1/deals", { headers: { "x-api-key": secret } }));
	expect(response.status).toBe(200);
	expect(list).not.toContain(secret);
});
