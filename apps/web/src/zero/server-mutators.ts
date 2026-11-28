import {
	ForbiddenError,
	InvalidInputError,
	moveDealToStage,
	NotFoundError,
	renameModule,
	type Transaction,
} from "@openlangen/core";
import { defineMutators, defineMutatorWithType } from "@rocicorp/zero";
import { ApplicationError } from "@rocicorp/zero/server";
import { moveToStageArgs, mutators, renameModuleArgs } from "./mutators";
import type { Schema, ZeroContext } from "./schema";

export interface ServerMutatorContext extends ZeroContext {
	onCoreDuration?: (ms: number) => void;
	onOutcome?: (outcome: "ok" | "refused" | "error", cause?: unknown) => void;
}

const defineServerMutator = defineMutatorWithType<Schema, ServerMutatorContext, Transaction>();

function mapMoveError(error: unknown, onOutcome?: ServerMutatorContext["onOutcome"]): never {
	if (error instanceof ForbiddenError) {
		onOutcome?.("refused", error);
		throw new ApplicationError("You don't have permission to move deals in this workspace.", { cause: error });
	}
	if (error instanceof NotFoundError) {
		onOutcome?.("refused", error);
		if (error.resource === "deal") {
			throw new ApplicationError("That deal no longer exists.", { cause: error });
		}
		if (error.resource === "stage") {
			throw new ApplicationError("That stage no longer exists.", { cause: error });
		}
		throw new ApplicationError(error.message, { cause: error });
	}
	if (error instanceof InvalidInputError) {
		onOutcome?.("refused", error);
		if (error.field === "stageId" && error.reason.includes("pipeline")) {
			throw new ApplicationError("That stage isn't in this pipeline.", { cause: error });
		}
		throw new ApplicationError(error.message, { cause: error });
	}
	onOutcome?.("error", error);
	throw new ApplicationError("Couldn't save your change. Try again.", { cause: error });
}

function mapRenameError(error: unknown, onOutcome?: ServerMutatorContext["onOutcome"]): never {
	if (error instanceof ForbiddenError) {
		onOutcome?.("refused", error);
		throw new ApplicationError("You don't have permission to rename modules in this workspace.", { cause: error });
	}
	if (error instanceof InvalidInputError || error instanceof NotFoundError) {
		onOutcome?.("refused", error);
		throw new ApplicationError(error.message, { cause: error });
	}
	onOutcome?.("error", error);
	throw new ApplicationError("Couldn't save your change. Try again.", { cause: error });
}

async function runServerCore(
	ctx: ServerMutatorContext,
	execute: () => Promise<unknown>,
	mapError: (error: unknown, onOutcome?: ServerMutatorContext["onOutcome"]) => never
) {
	const started = performance.now();
	try {
		await execute();
		ctx.onOutcome?.("ok");
	} catch (error) {
		mapError(error, ctx.onOutcome);
	} finally {
		ctx.onCoreDuration?.(performance.now() - started);
	}
}

export const serverMutators = defineMutators(mutators, {
	deal: {
		moveToStage: defineServerMutator(moveToStageArgs, async ({ tx, ctx, args }) => {
			if (tx.location !== "server") {
				return;
			}
			await runServerCore(
				ctx,
				() => moveDealToStage(tx.dbTransaction.wrappedTransaction, { kind: "member", userId: ctx.userId }, args),
				mapMoveError
			);
		}),
	},
	customization: {
		renameModule: defineServerMutator(renameModuleArgs, async ({ tx, ctx, args }) => {
			if (tx.location !== "server") {
				return;
			}
			await runServerCore(
				ctx,
				() => renameModule(tx.dbTransaction.wrappedTransaction, { kind: "member", userId: ctx.userId }, args),
				mapRenameError
			);
		}),
	},
});
