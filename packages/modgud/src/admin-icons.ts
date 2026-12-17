import appIcon from '../../../app.svg' with { type: 'text' };
import favicon16 from '../../../favicon-16.svg' with { type: 'text' };
import favicon32 from '../../../favicon-32.svg' with { type: 'text' };

// The Modgud icons the Admin listener serves (docs/oauth.md, "Admin listener
// endpoints"). The SVG masters sit at the checkout root; the build embeds
// their text, so the binary needs neither the checkout nor its directory.

const ICONS = new Map(
  Object.entries({
    '/app.svg': appIcon,
    '/favicon-16.svg': favicon16,
    '/favicon-32.svg': favicon32,
  }).map(([path, text]) => [path, new TextEncoder().encode(text)]),
);

// The answer for an icon path, or undefined for any other path.
export const answerIcon = (request: Request, pathname: string) => {
  const icon = ICONS.get(pathname);
  if (icon === undefined) {
    return undefined;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', {
      headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' },
      status: 405,
    });
  }
  return new Response(request.method === 'HEAD' ? null : icon, {
    headers: {
      'Cache-Control': 'public, max-age=86400',
      'Content-Length': String(icon.byteLength),
      'Content-Security-Policy': "default-src 'none'",
      'Content-Type': 'image/svg+xml',
      'X-Content-Type-Options': 'nosniff',
    },
  });
};
