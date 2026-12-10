export const ANALYZER_VERSION = '1.0.0';

/** No network access: validates identity before the client uses the official player. */
export function songsterrSource(input: string) {
  let url: URL;
  try { url = new URL(input); } catch { throw new Error('A valid HTTPS Songsterr tab URL is required.'); }
  const match = /^\/a\/wsa\/[a-z0-9-]*tab-s([1-9][0-9]{0,11})\/?$/i.exec(url.pathname);
  if (url.protocol !== 'https:' || !['songsterr.com', 'www.songsterr.com'].includes(url.hostname) ||
    url.port || url.username || url.password || !match)
    throw new Error('Only https://www.songsterr.com/a/wsa/...-tab-s123 tab links are accepted.');
  const part = url.searchParams.get('part');
  if (part !== null && !/^[0-9]{1,4}$/.test(part)) throw new Error('Invalid Songsterr part selector.');
  return {
    provider: 'songsterr' as const, songId: match[1],
    url: `https://www.songsterr.com${url.pathname.replace(/\/$/, '')}`,
    requestedPart: part,
    audioKind: 'songsterr-synth' as const,
    acquisition: 'official-plus-wav-export' as const,
  };
}
