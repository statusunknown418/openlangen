// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkspaceSidebar } from "../src/components/workspace-sidebar";

const mockState = {
	creditBalance: undefined as { balance: number; workspaceId: string } | undefined,
};

vi.mock("@rocicorp/zero/react", () => ({
	useZero: () => ({
		mutate: vi.fn(),
	}),
	useQuery: (query: unknown) => {
		const q = query as { customQueryID?: { name?: string }; name?: string } | undefined;
		const name = q?.customQueryID?.name ?? q?.name ?? "";
		if (name.includes("creditBalance")) {
			return [mockState.creditBalance, { type: "complete" }] as const;
		}
		if (name.includes("moduleLabels")) {
			return [[], { type: "complete" }] as const;
		}
		return [{ id: "org_test", name: "Acme", slug: "acme" }, { type: "complete" }] as const;
	},
}));

vi.mock("@tanstack/react-router", () => ({
	Link: ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
		createElement("a", { href: "#", ...props }, children),
	useNavigate: () => vi.fn(),
	useRouterState: () => "/w/acme/deals",
}));

vi.mock("@/components/ui/sidebar", () => {
	const passthrough = ({ children }: { children?: ReactNode }) => createElement("div", null, children);
	return {
		Sidebar: ({ children }: { children?: ReactNode }) => createElement("aside", null, children),
		SidebarContent: passthrough,
		SidebarFooter: passthrough,
		SidebarGroup: passthrough,
		SidebarGroupContent: passthrough,
		SidebarHeader: passthrough,
		SidebarMenu: passthrough,
		SidebarMenuButton: ({ children }: { children?: ReactNode }) => createElement("div", null, children),
		SidebarMenuItem: passthrough,
	};
});

vi.mock("@/components/ui/menu", () => {
	const passthrough = ({ children }: { children?: ReactNode }) => createElement("div", null, children);
	return {
		Menu: passthrough,
		MenuGroup: passthrough,
		MenuGroupLabel: passthrough,
		MenuItem: passthrough,
		MenuLinkItem: passthrough,
		MenuPopup: passthrough,
		MenuTrigger: passthrough,
	};
});

vi.mock("@/components/ui/toast", () => ({
	toastManager: { add: vi.fn() },
}));

vi.mock("@/lib/auth-client", () => ({
	authClient: { signOut: vi.fn() },
	displayName: (user: { name: string }) => user.name,
}));

vi.mock("@/zero/mutators", () => ({
	mutators: {
		customization: {
			renameModule: vi.fn(),
		},
	},
}));

vi.mock("@/zero/queries", () => ({
	dealsModuleLabel: () => "Deals",
	queries: {
		creditBalance: () => ({ name: "creditBalance" }),
		moduleLabels: () => ({ name: "moduleLabels" }),
		workspaceBySlug: () => ({ name: "workspaceBySlug" }),
	},
}));

afterEach(() => {
	cleanup();
	mockState.creditBalance = undefined;
});

describe("WorkspaceSidebar credit balance", () => {
	it("displays Credits with accessible name 'Credit balance' and updates live as balance drops", () => {
		mockState.creditBalance = { workspaceId: "org_test", balance: 10_000_000 };
		const props = {
			fallbackWorkspaceName: "Acme",
			user: { email: "founder@acme.test", name: "Alvaro" },
			workspaceId: "org_test",
			workspaceSlug: "acme",
		};

		const { getByLabelText, getByText, rerender } = render(createElement(WorkspaceSidebar, props));

		expect(getByText("Credits")).toBeTruthy();
		const balanceEl = getByLabelText("Credit balance");
		expect(balanceEl.textContent).toBe("$10.00");

		// Simulate Zero syncing a lower balance after a Kyla reply.
		mockState.creditBalance = { workspaceId: "org_test", balance: 9_999_850 };
		rerender(createElement(WorkspaceSidebar, props));
		expect(getByLabelText("Credit balance").textContent).toBe("$9.99985");
	});
});
