import { log } from "evlog";

/** Resend credentials. Without them no email leaves the server (tests, local runs). */
export interface AuthEmailConfig {
	AUTH_EMAIL_FROM: string;
	RESEND_API_KEY: string;
}

export interface AuthEmail {
	/** Printed to the dev server console instead of sending, only with `NODE_ENV=development`. */
	devLine: string;
	html: string;
	subject: string;
	text: string;
	to: string;
}

const RESEND_SEND_EMAIL_URL = "https://api.resend.com/emails";

/** Sends every auth email: one `fetch` to Resend's send-email API, never logging the content or full address. */
export async function sendAuthEmail(config: AuthEmailConfig | undefined, email: AuthEmail): Promise<void> {
	if (!config) {
		if (process.env.NODE_ENV === "development") {
			console.info(email.devLine);
		}
		return;
	}
	const response = await fetch(RESEND_SEND_EMAIL_URL, {
		method: "POST",
		headers: { authorization: `Bearer ${config.RESEND_API_KEY}`, "content-type": "application/json" },
		body: JSON.stringify({
			from: config.AUTH_EMAIL_FROM,
			to: email.to,
			subject: email.subject,
			text: email.text,
			html: email.html,
		}),
	});
	if (!response.ok) {
		log.error({
			action: "auth.email_send_failed",
			resendStatus: response.status,
			recipientDomain: email.to.split("@").at(-1),
		});
	}
}
