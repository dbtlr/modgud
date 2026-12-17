import { isIP } from 'node:net';

import headerArt from './assets/header.svg' with { type: 'text' };
import { LOOPBACK_HOSTS, unbracketed } from './uri.ts';

// The Admin listener's pages (docs/oauth.md, "Admin listener endpoints" and
// "Approval page"): plain server-rendered HTML with inline styles and no
// script, which loads only the Admin listener's own icons. Every value a client supplied passes through `shown`, which strips
// control and bidirectional-formatting characters and escapes HTML.

// Control characters (C0, DEL, C1) and bidirectional-formatting characters.
const UNSHOWN = /[\p{Cc}\p{Bidi_Control}]/gu;

const HTML_ESCAPES: Record<string, string> = {
  '"': '&quot;',
  '&': '&amp;',
  "'": '&#39;',
  '<': '&lt;',
  '>': '&gt;',
};

const escapeHtml = (text: string) =>
  text.replaceAll(/["&'<>]/gu, (character) => HTML_ESCAPES[character] ?? '');

// A value as a page shows it: without control or bidirectional-formatting
// characters, HTML-escaped.
export const shown = (text: string) => escapeHtml(text.replaceAll(UNSHOWN, ''));

// A URI's host and port as a page shows them: the URL parser's ASCII form, in
// which an international name is punycode.
export const hostOf = (uri: string) => new URL(uri).host;

const isIpLiteral = (uri: string) => isIP(unbracketed(new URL(uri).hostname)) !== 0;

// The characters an origin with a domain name or IP-literal host may hold.
// Registration already refuses any other, so this only backs it up: an origin
// with any other character is never spliced into the policy.
const PLAIN_ORIGIN = /^[a-z0-9.:\-[\]/]+$/u;

// The page's Content-Security-Policy. The redirect URI's origin is a form
// action so the browser follows Approve's and Deny's redirect to it; CSP
// cannot name an IP-literal host, so then the policy has no form-action.
const formAction = (redirectUri: string | undefined) => {
  if (redirectUri === undefined) {
    return "form-action 'self'; ";
  }
  if (isIpLiteral(redirectUri)) {
    return '';
  }
  const { origin } = new URL(redirectUri);
  return PLAIN_ORIGIN.test(origin) ? `form-action 'self' ${origin}; ` : "form-action 'self'; ";
};

export const contentSecurityPolicy = (redirectUri: string | undefined) =>
  `default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; ${formAction(redirectUri)}frame-ancestors 'none'`;

// Headers every page carries.
export const pageHeaders = (redirectUri: string | undefined) =>
  new Headers({
    'Cache-Control': 'no-store',
    'Content-Security-Policy': contentSecurityPolicy(redirectUri),
    'Content-Type': 'text/html; charset=utf-8',
    'Referrer-Policy': 'same-origin',
    'X-Content-Type-Options': 'nosniff',
  });

// One card under the Modgud header, light or dark as the system asks. A narrow
// screen puts labels above values. Deny shows left of Approve, but Approve
// comes first in the markup, so Enter in the code field approves.
const STYLE = `
*{box-sizing:border-box}
:root{color-scheme:light dark;--page:#dfddea;--card:#fff;--edge:transparent;--ink:#251d32;--dim:#575364;--host:#115963;--attention:#914b05;--rule:#dedce4;--button:#115963;--on-button:#fff;--outline:#96919f;--field:#fff;--field-edge:#868196;--placeholder:#70697b;--warning:#fff1cc;--on-warning:#5b3405;--warning-edge:#bd6900;--error:#ffe9e7;--on-error:#8d2336;--error-edge:#ad3043;--focus:#cf6529}
@media (prefers-color-scheme:dark){:root{--page:#191628;--card:#2b243b;--edge:#463d58;--ink:#fff6e8;--dim:#d3cde1;--host:#87efd6;--attention:#ffd18b;--rule:#514963;--button:#79f4d4;--on-button:#172438;--outline:#9890aa;--field:#211c2f;--field-edge:#968ea8;--placeholder:#b5aeca;--warning:#4a3a24;--on-warning:#fff0c4;--warning-edge:#ffbe60;--error:#542a42;--on-error:#ffded3;--error-edge:#ff937f;--focus:#ffb486}}
body{margin:0;container-type:inline-size;padding:clamp(16px,calc(12vw - 60px),42px) clamp(16px,calc(10vw - 50px),32px);background:var(--page);color:var(--ink);font:16px/1.42 -apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;overflow-wrap:anywhere}
main{max-width:656px;margin:auto;overflow:hidden;border-radius:16px;background:var(--card);outline:1px solid var(--edge);box-shadow:0 5px 26px #291c4420}
.sky{background:#251d32}
.sky svg{display:block;width:100%;height:auto}
.content{padding:clamp(20px,4cqw,30px) clamp(18px,5cqw,34px) clamp(24px,4.8cqw,34px)}
h1{margin:0;font-size:clamp(23px,4.1cqw,28px);line-height:1.18;letter-spacing:-.03em;text-wrap:balance}
p,dl,dd{margin:0}
.explain{margin:11px 0 2px;font-size:15px;color:var(--dim);text-wrap:pretty}
.host{font-size:clamp(25px,4.8cqw,34px);font-weight:700;line-height:1.22;letter-spacing:-.03em;color:var(--host);direction:ltr;unicode-bidi:isolate}
.host.attention{color:var(--attention)}
.warning,.error{padding:12px 16px;border-left:4px solid;font-size:15px}
.warning{margin-top:10px;border-color:var(--warning-edge);background:var(--warning);color:var(--on-warning)}
.warning b{display:block;margin-bottom:4px}
.error{margin:16px 0;border-color:var(--error-edge);background:var(--error);color:var(--on-error)}
.error code{font-weight:600;white-space:nowrap}
dl{display:grid;grid-template-columns:132px minmax(0,1fr);gap:13px 12px;margin-top:18px;padding:18px 0;border-block:1px solid var(--rule);line-height:1.35}
dt{font-size:14px;font-weight:600;color:var(--dim)}
dt span{display:block;font-size:13px;font-weight:400}
dd{min-width:0;font-size:15px;direction:ltr;unicode-bidi:isolate}
code,input{font-family:"SFMono-Regular",Consolas,"Liberation Mono",monospace;font-variant-ligatures:none}
code{font-size:14px}
dd code{text-wrap:pretty}
.resource{display:block;margin-top:2px}
form{margin-top:18px}
label{display:block;font-size:17px;font-weight:700}
.hint{margin:4px 0 14px;font-size:15px;color:var(--dim);text-wrap:pretty}
.hint code{color:inherit;font-weight:600;white-space:nowrap}
.entry,.actions{display:flex;align-items:center;gap:12px}
.actions{flex-direction:row-reverse}
input{flex:1;min-width:0;min-height:48px;padding:8px 14px;border:1px solid var(--field-edge);border-radius:8px;background:var(--field);color:var(--ink);font-size:19px;letter-spacing:.07em}
input::placeholder{color:var(--placeholder);opacity:1}
input[aria-invalid="true"]{border:2px solid var(--error-edge)}
button,.back a{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:10px 22px;border-radius:8px;font-family:inherit;font-size:16px;font-weight:600;line-height:1.2;cursor:pointer}
.approve,.back a{border:1px solid var(--button);background:var(--button);color:var(--on-button);text-decoration:none}
.deny{border:1px solid var(--outline);background:transparent;color:inherit}
:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
.message{margin-top:14px;max-width:54ch}
.back{margin-top:20px}
@container (width < 526px){
dl{grid-template-columns:1fr;gap:4px}
dt:not(:first-child){margin-top:9px}
dt span{display:inline;font-size:14px}
dt span::before{content:" · "}
.entry{display:block}
input{width:100%}
.actions{margin-top:12px}
button{flex:1;padding-inline:10px}
}
@media (max-width:710px){main{border-radius:12px}}
@media (max-width:580px){dd code{font-size:13.5px}}
`;

// The Modgud header, embedded at build time and shown inline, so a page
// fetches nothing to draw it.
const HEADER = headerArt.trim();

// A whole page around trusted markup.
const layout = (title: string, content: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Modgud</title>
<link rel="icon" type="image/svg+xml" sizes="16x16" href="/favicon-16.svg">
<link rel="icon" type="image/svg+xml" sizes="32x32" href="/favicon-32.svg">
<style>${STYLE}</style>
</head>
<body>
<main>
<header class="sky">${HEADER}</header>
<div class="content">
${content}
</div>
</main>
</body>
</html>
`;

// Why the page is shown again: a rejected code, codes refused for a while
// without being checked, or a form without a choice. Only a rejected code
// marks the field invalid.
export type ApprovalError = 'no-choice' | 'paused' | 'rejected-code';

const APPROVAL_ERRORS: Record<ApprovalError, string> = {
  'no-choice': 'Choose Approve or Deny.',
  paused: 'Too many wrong Pairing codes. Wait a few minutes and try again.',
  'rejected-code':
    'That Pairing code is wrong, expired, or already used. Check it, or run <code>modgud pair</code> for a new one.',
};

export type ApprovalPage = {
  // The pending request's identifier, the only value the form carries.
  pendingId: string;
  // Where the authorization code goes.
  redirectUri: string;
  serviceName: string;
  resource: string;
  clientName: string | undefined;
  // A metadata document's URL, when the client is one.
  metadataUrl: string | undefined;
  // What went wrong with the last attempt.
  error?: ApprovalError;
};

// The warnings shown under the destination host. Each has its own condition,
// so a page can show both.
const approvalWarnings = (redirectUri: string, metadataUrl: string | undefined) => {
  const redirect = new URL(redirectUri);
  const warnings: string[] = [];
  if (metadataUrl !== undefined && redirect.hostname !== new URL(metadataUrl).hostname) {
    warnings.push(
      `<b>Check the destination</b> The client published its metadata at <strong>${shown(hostOf(metadataUrl))}</strong>. The authorization code will go to <strong>${shown(redirect.host)}</strong>.`,
    );
  }
  if (LOOPBACK_HOSTS.has(redirect.hostname)) {
    warnings.push(
      '<b>Local program</b> A program on this device will receive the authorization code.',
    );
  }
  return warnings;
};

const pairingField = (error: ApprovalError | undefined) => {
  const invalid = error === 'rejected-code' ? ' aria-invalid="true"' : '';
  const described = error === undefined ? 'pairing_hint' : 'pairing_hint pairing_error';
  return `<input id="pairing_code" name="pairing_code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="32" placeholder="XXXX-XXXX"${invalid} aria-describedby="${described}">`;
};

export const renderApprovalPage = (page: ApprovalPage) => {
  const metadataHost = page.metadataUrl === undefined ? undefined : hostOf(page.metadataUrl);
  const warnings = approvalWarnings(page.redirectUri, page.metadataUrl);
  return layout(
    'Approve a connection',
    `<h1>Approve a connection?</h1>
<p class="explain">Approving sends an authorization code to</p>
<p class="host${warnings.length === 0 ? '' : ' attention'}">${shown(hostOf(page.redirectUri))}</p>
${warnings.map((warning) => `<p class="warning">${warning}</p>\n`).join('')}<dl>
<dt>Redirect URI</dt><dd><code>${shown(page.redirectUri)}</code></dd>
<dt>Service</dt><dd><strong>${shown(page.serviceName)}</strong><code class="resource">${shown(page.resource)}</code></dd>
<dt>Client name <span>chosen by the client</span></dt><dd>${page.clientName === undefined ? '<em>None given</em>' : shown(page.clientName)}</dd>
${metadataHost === undefined ? '' : `<dt>Metadata from</dt><dd><code>${shown(metadataHost)}</code></dd>\n`}</dl>
<form method="post" action="/authorize">
<input type="hidden" name="request" value="${shown(page.pendingId)}">
<label for="pairing_code">Pairing code</label>
<p class="hint" id="pairing_hint">Run <code>modgud pair</code> on the Modgud host.</p>
${page.error === undefined ? '' : `<p class="error" id="pairing_error" role="alert">${APPROVAL_ERRORS[page.error]}</p>\n`}<div class="entry">
${pairingField(page.error)}
<div class="actions">
<button type="submit" name="action" value="approve" class="approve">Approve</button>
<button type="submit" name="action" value="deny" class="deny">Deny</button>
</div>
</div>
</form>`,
  );
};

export type ErrorPage = {
  title: string;
  message: string;
  // A link back to the client, carrying the OAuth error.
  returnTo?: { href: string; host: string };
};

export const renderErrorPage = (page: ErrorPage) =>
  layout(
    shown(page.title),
    `<h1>${shown(page.title)}</h1>
<p class="message">${shown(page.message)}</p>
${page.returnTo === undefined ? '' : `<p class="back"><a href="${shown(page.returnTo.href)}">Return to ${shown(page.returnTo.host)}</a></p>`}`,
  );
