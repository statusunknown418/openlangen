import { type Actor, assertModelPriced, type KeySource, VERCEL_GATEWAY_PROVIDER } from "@openlangen/core";
import type { AnyTextAdapter, TextOptions } from "@tanstack/ai";
import {
	getVercelGatewayApiKeyFromEnv,
	VERCEL_GATEWAY_CHAT_MODELS,
	type VercelGatewayChatModel,
	VercelGatewayTextAdapter,
	type VercelGatewayTextConfig,
} from "@tanstack/ai-vercel-gateway";

export const DEFAULT_KYLA_MODEL = "anthropic/claude-haiku-5.5" as const satisfies VercelGatewayChatModel;

/**
 * Constant system prompt with zero per-request dynamic data (no timestamps,
 * workspace names, or member names) so Anthropic's prompt cache prefix stays
 * identical across turns.
 */
export const KYLA_SYSTEM_PROMPT = [
	"You are Kyla, the built-in AI agent inside openlangen.",
	"Help workspace members inspect and update their CRM records and settings accurately and concisely.",
	"Act only through your available tools—never claim you changed a record unless a tool succeeded.",
	"When a member's request could match more than one record, ask them to clarify which one they mean before acting.",
	"When a tool refuses an action due to permissions or validation, explain the refusal clearly in plain language.",
].join("\n");

export type KylaActor = Extract<Actor, { kind: "kyla" }>;

export { mapCoreError, type ToolFailure, type ToolResult, withToolErrors } from "./errors";
export {
	formatFindDealsLabel,
	formatKylaToolCallLabel,
	formatMoveDealToStageLabel,
	formatRenameModuleLabel,
	mergeKylaToolLabelContext,
	type ToolCallLabelInput,
	type ToolContextPart,
	type ToolLabelContext,
	type ToolLabelResult,
	type ToolLabelStatus,
} from "./labels";
export {
	createKylaTimingMiddleware,
	createOutOfTimeChunks,
	DEFAULT_KYLA_MAX_ITERATIONS,
	DEFAULT_KYLA_TURN_BUDGET_MS,
	KYLA_OUT_OF_TIME_MESSAGE,
	type KylaBudgetExhaustedHandler,
	type KylaTimingMiddleware,
	type KylaTimingMiddlewareOptions,
	type KylaTimingTelemetry,
} from "./timing-middleware";
export {
	findDealsTool,
	type KylaToolContext,
	kylaTools,
	MAX_FIND_DEALS_RESULTS,
	moveDealToStageTool,
	recordTools,
	renameModuleTool,
} from "./tools";
export {
	createKylaUsageMiddleware,
	type KylaUsageMiddleware,
	type KylaUsageMiddlewareOptions,
	type KylaUsageTelemetry,
	type MappedTokenUsage,
	mapTokenUsage,
} from "./usage-middleware";

export type KylaKeySource = KeySource;

export interface KylaModelResult {
	adapter: AnyTextAdapter;
	keySource: KylaKeySource;
	model: string;
}

export type KylaModelResolver = (workspaceId: string) => KylaModelResult | Promise<KylaModelResult>;

export interface KylaModelConfig {
	apiKey?: string;
	fetch?: VercelGatewayTextConfig["fetch"];
	model?: string;
}

const VALID_GATEWAY_MODELS: ReadonlySet<string> = new Set(VERCEL_GATEWAY_CHAT_MODELS);

function isVercelGatewayChatModel(value: string): value is VercelGatewayChatModel {
	return VALID_GATEWAY_MODELS.has(value);
}

/**
 * Vercel AI Gateway Chat Completions adapter with an explicit `reasoning: { enabled: false }`
 * fallback when `reasoning: "off"` is requested on a model not yet listed in
 * `@tanstack/ai-vercel-gateway`'s `VERCEL_GATEWAY_MODEL_REASONING` table (such as
 * `anthropic/claude-haiku-5.5`, which enables adaptive thinking by default).
 */
class KylaVercelGatewayTextAdapter<
	TModel extends VercelGatewayChatModel = VercelGatewayChatModel,
> extends VercelGatewayTextAdapter<TModel> {
	protected override mapOptionsToRequest(options: TextOptions) {
		const params = super.mapOptionsToRequest(options);
		if (options.reasoning?.level === "off" && !("reasoning" in params)) {
			Object.assign(params, { reasoning: { enabled: false } });
		}
		return params;
	}
}

function resolveModelName(model?: string): VercelGatewayChatModel {
	const value = model?.trim() || process.env.KYLA_MODEL?.trim() || DEFAULT_KYLA_MODEL;
	if (!isVercelGatewayChatModel(value)) {
		throw new Error(`Unsupported KYLA_MODEL "${value}". Expected a Vercel AI Gateway chat model ID.`);
	}
	assertModelPriced(VERCEL_GATEWAY_PROVIDER, value);
	return value;
}

/**
 * Single seam that resolves the model adapter and key source for a workspace.
 * Future own-key support (ADR 0011) will check the workspace's encrypted
 * credential before falling back to the platform key.
 */
export function kylaModel(_workspaceId: string, config?: KylaModelConfig): KylaModelResult {
	const apiKey = config?.apiKey ?? getVercelGatewayApiKeyFromEnv();
	const model = resolveModelName(config?.model);
	const adapterConfig: VercelGatewayTextConfig = config?.fetch ? { apiKey, fetch: config.fetch } : { apiKey };
	const adapter = new KylaVercelGatewayTextAdapter(adapterConfig, model) as unknown as AnyTextAdapter;
	return { adapter, keySource: "platform", model };
}

export function createKylaModel(config: KylaModelConfig): KylaModelResolver {
	// Fail fast at startup/wiring time if the configured model is unsupported or unpriced.
	const model = resolveModelName(config.model);
	return (workspaceId: string) => kylaModel(workspaceId, { ...config, model });
}

export function createKylaChatOptions(resolved: KylaModelResult) {
	return {
		adapter: resolved.adapter,
		systemPrompts: [KYLA_SYSTEM_PROMPT],
		reasoning: "off" as const,
		promptCache: "short" as const,
		...(resolved.adapter.name === "vercel-gateway" ? { modelOptions: { gateway: { caching: "auto" as const } } } : {}),
	};
}
