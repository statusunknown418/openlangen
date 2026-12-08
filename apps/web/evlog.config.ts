import { waitUntil } from "@vercel/functions";
import { defineEvlog } from "evlog";
import { createAxiomDrain } from "evlog/axiom";

const axiomDrain = createAxiomDrain();

export default defineEvlog({
	drain: (ctx) => {
		if (!(process.env.AXIOM_API_KEY && process.env.AXIOM_DATASET)) {
			return;
		}
		const task = Promise.resolve(axiomDrain(ctx)).catch(() => {
			// Drain failures must never break responses or surface as unhandled rejections.
		});
		waitUntil(task);
		return task;
	},
});
