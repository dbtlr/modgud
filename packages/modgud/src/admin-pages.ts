import { isIP } from 'node:net';

import headerArt from './assets/header.svg' with { type: 'text' };
import { LOOPBACK_HOSTS, unbracketed } from './uri.ts';

import pageStyles from './assets/admin.css' with { type: 'text' };

// The Admin listener renders the pages without scripts. Only the icons need
// a separate request. Pass client values through `shown` before displaying them.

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

// A whole page around trusted markup.
const layout = (title: string, content: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Modgud</title>
<link rel="icon" type="image/svg+xml" sizes="any" href="/app.svg">
<link rel="icon" type="image/svg+xml" sizes="16x16" href="/favicon-16.svg">
<link rel="icon" type="image/svg+xml" sizes="32x32" href="/favicon-32.svg">
<style>${pageStyles}</style>
</head>
<body>
<main>
<header class="sky">${headerArt.trim()}</header>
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
