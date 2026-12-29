import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { load } from "./load.mjs";

const KEYS = ["NEXT_PUBLIC_EMAILJS_SERVICE_ID", "NEXT_PUBLIC_EMAILJS_TEMPLATE_ID", "NEXT_PUBLIC_EMAILJS_PUBLIC_KEY"];
const LETTER = { from_name: "Test", reply_to: "test@example.com", message: "Hello" };
let copies = 0;

/** The module as it is built with these keys. No request ever leaves: fetch is replaced in every test that sends. */
async function mailWith(keys) {
  KEYS.forEach((key, i) => { process.env[key] = keys[i]; });
  try {
    return await load("lib/mail", `copy ${(copies += 1)}`);
  } finally {
    KEYS.forEach((key) => { delete process.env[key]; });
  }
}
afterEach(() => mock.restoreAll());

test("the form is offered only with all three keys", async () => {
  assert.equal((await mailWith(["a", "b", "c"])).mailReady, true);
  for (const keys of [["", "b", "c"], ["a", "", "c"], ["a", "b", ""], ["a", "b", " "]]) assert.equal((await mailWith(keys)).mailReady, false);
  assert.equal((await load("lib/mail", "no keys")).mailReady, false);
});
test("a letter goes to the mail service with the keys and nothing else", async () => {
  const post = mock.method(globalThis, "fetch", async () => new Response("OK"));
  const { MAIL_SERVICE, sendMail } = await mailWith(["a", "b", "c"]);
  assert.equal(await sendMail(LETTER), "sent");
  const [address, { method, body }] = post.mock.calls[0].arguments;
  assert.equal(address, `${MAIL_SERVICE}/api/v1.0/email/send-form`);
  assert.equal(method, "POST");
  assert.deepEqual(Object.fromEntries(body), { ...LETTER, service_id: "a", template_id: "b", user_id: "c" });
});
test("a refusal or a dead line is a failure", async () => {
  mock.method(console, "error", () => {});
  const { sendMail } = await mailWith(["a", "b", "c"]);
  mock.method(globalThis, "fetch", async () => new Response("no", { status: 422 }));
  assert.equal(await sendMail(LETTER), "failed");
  mock.method(globalThis, "fetch", async () => { throw new TypeError("Failed to fetch"); });
  assert.equal(await sendMail(LETTER), "failed");
});
test("no answer in time stops the request, and is told apart from a failure", async () => {
  let signal;
  mock.method(globalThis, "fetch", (_, options) => new Promise((_, reject) => {
    signal = options.signal;
    signal.addEventListener("abort", () => reject(signal.reason));
  }));
  const { sendMail } = await mailWith(["a", "b", "c"]);
  assert.equal(await sendMail(LETTER, 20), "unsure");
  assert.equal(signal.aborted, true);
});
