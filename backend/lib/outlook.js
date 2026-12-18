import { PublicClientApplication } from "@azure/msal-node";
import open from "open";
import { z } from "zod";

const scopes = ["https://graph.microsoft.com/Mail.Send"];
let session = null;

export function outlookReady() {
  return Boolean(session);
}

export async function connectOutlook() {
  session = null;
  const tenantId = process.env.OUTLOOK_TENANT_ID;
  const clientId = process.env.OUTLOOK_CLIENT_ID;
  if (
    !z.guid().safeParse(tenantId).success ||
    !z.guid().safeParse(clientId).success
  ) {
    console.warn(
      "Outlook needs OUTLOOK_TENANT_ID and OUTLOOK_CLIENT_ID in backend/.env."
    );
    return;
  }

  try {
    const client = new PublicClientApplication({
      auth: {
        clientId,
        authority: "https://login.microsoftonline.com/" + tenantId,
      },
    });
    console.log("Sign in with the university mailbox in the Microsoft window.");
    const result = await client.acquireTokenInteractive({
      scopes,
      prompt: "select_account",
      openBrowser: async function (url) {
        await open(url);
      },
    });
    if (!result.account) throw new Error("Missing Outlook account");
    session = { client, account: result.account };
    console.log("Outlook is ready for Recipedia password resets.");
  } catch {
    console.error(
      "Outlook sign-in failed. Check the app registration and delegated Mail.Send permission, then restart Express."
    );
  }
}

export async function sendOutlookMail(email, subject, text) {
  if (!session) throw new Error("Outlook is disconnected.");
  const { client, account } = session;
  let token;
  try {
    token = await client.acquireTokenSilent({ account, scopes });
  } catch (error) {
    if (error.name === "InteractionRequiredAuthError") session = null;
    throw new Error("Outlook could not authorize email.");
  }

  const response = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token.accessToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: {
        subject,
        body: { contentType: "Text", content: text },
        toRecipients: [{ emailAddress: { address: email } }],
      },
      saveToSentItems: false,
    }),
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 401 || response.status === 403) session = null;
  if (response.status !== 202) throw new Error("Outlook rejected the message.");
}
