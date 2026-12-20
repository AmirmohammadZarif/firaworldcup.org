/**
 * A plain-text reply, as the raw RFC 5322 message Cloudflare's
 * `message.reply()` sends.
 *
 * Cloudflare only lets a Worker reply to the message it received, from the
 * address that message was sent to, and requires `In-Reply-To` to name the
 * original — which is also what makes the reply thread under the sender's
 * email in their client.
 *
 * Built by hand rather than with a library: one text part is all we send.
 * Everything non-ASCII (Persian subjects, the curly quotes in our own text)
 * is encoded, so no mail server mangles it.
 */

const encoder = new TextEncoder();

function base64(text) {
  let binary = "";
  for (const byte of encoder.encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** An RFC 2047 encoded-word, only when the header needs one. */
export function encodeHeader(value) {
  const text = String(value ?? "").replace(/[\r\n]+/g, " ");
  return /^[\x20-\x7e]*$/.test(text) ? text : `=?UTF-8?B?${base64(text)}?=`;
}

/** "Re: …", without stacking "Re: Re: …". */
export function replySubject(subject) {
  const text = String(subject ?? "").trim();
  return /^re\s*:/i.test(text) ? text : `Re: ${text}`;
}

/**
 * @param {object} args
 * @param {string} args.from        the intake address the email was sent to
 * @param {string} args.to          the sender
 * @param {string} args.subject     the original subject
 * @param {string} [args.messageId] the original Message-ID, angle brackets included
 * @param {string} args.text        the reply body
 * @param {Date}   [args.date]
 */
export function buildReply({ from, to, subject, messageId, text, date = new Date() }) {
  const domain = String(from).split("@")[1] || "firaworldcup.org";
  const id = `<${crypto.randomUUID()}@${domain}>`;
  const body = base64(text.replace(/\r?\n/g, "\r\n"))
    .match(/.{1,76}/g)
    .join("\r\n");

  const headers = [
    `From: FIRA website <${from}>`,
    `To: ${to}`,
    `Subject: ${encodeHeader(replySubject(subject))}`,
    `Date: ${date.toUTCString()}`,
    `Message-ID: ${id}`,
    ...(messageId ? [`In-Reply-To: ${messageId}`, `References: ${messageId}`] : []),
    // Tells auto-responders and ticket systems not to answer this one.
    "Auto-Submitted: auto-replied",
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="utf-8"',
    "Content-Transfer-Encoding: base64",
  ];

  return `${headers.join("\r\n")}\r\n\r\n${body}\r\n`;
}
