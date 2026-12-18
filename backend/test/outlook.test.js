import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { PublicClientApplication } from "@azure/msal-node";
import { connectOutlook } from "../lib/outlook.js";
import { mailConfigured, sendResetCode } from "../lib/mailer.js";

test("Outlook sends only to the reset address using the signed-in mailbox", async function (t) {
  process.env.MAIL_PROVIDER = "outlook";
  process.env.OUTLOOK_CLIENT_ID = randomUUID();
  process.env.OUTLOOK_TENANT_ID = randomUUID();
  const account = { homeAccountId: randomUUID() };
  const accessToken = randomUUID();
  const scopes = ["https://graph.microsoft.com/Mail.Send"];
  const client = PublicClientApplication.prototype;
  const login = t.mock.method(
    client,
    "acquireTokenInteractive",
    async function (options) {
      assert.deepEqual(options.scopes, scopes);
      return { account };
    }
  );
  t.mock.method(client, "acquireTokenSilent", async function (options) {
    assert.deepEqual(options, { account, scopes });
    return { accessToken };
  });

  let status = 202;
  const recipient = "test@example.com";
  const deliver = t.mock.method(
    globalThis,
    "fetch",
    async function (url, options) {
      assert.equal(url, "https://graph.microsoft.com/v1.0/me/sendMail");
      assert.equal(options.method, "POST");
      assert.equal(options.headers.Authorization, "Bearer " + accessToken);
      const body = JSON.parse(options.body);
      assert.equal(body.saveToSentItems, false);
      assert.deepEqual(body.message.toRecipients, [
        { emailAddress: { address: recipient } },
      ]);
      assert.match(body.message.body.content, /\n012345\n/);
      return { status };
    }
  );

  assert.equal(mailConfigured(), false);
  await connectOutlook();
  assert.equal(mailConfigured(), true);
  await sendResetCode(recipient, "012345");
  status = 403;
  await assert.rejects(sendResetCode(recipient, "012345"), /rejected/);
  assert.equal(mailConfigured(), false);
  await assert.rejects(sendResetCode(recipient, "012345"), /disconnected/);
  assert.equal(deliver.mock.callCount(), 2);
  assert.equal(login.mock.callCount(), 1);
});
