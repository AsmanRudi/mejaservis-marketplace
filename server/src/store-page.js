const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

// Pratinjau tautan dibaca tanpa JavaScript, jadi nama toko harus sudah ada di HTML dari server.
export function storePage(html, { storeName, logoVersion }) {
  if (!storeName) return html;
  const name = escapeHtml(storeName);
  const about = `Servis HP dan laptop di ${name}. Setujui biayanya dulu, lalu pantau perbaikan dan garansinya.`;
  const page = html
    .replace(/<title>[^<]*/, () => `<title>${name}`)
    .replace(/(property="og:(?:title|site_name)" content=")[^"]*/g, (_all, start) => start + name)
    .replace(/((?:name="|property="og:)description" content=")[^"]*/g, (_all, start) => start + about);
  return logoVersion
    ? page.replace(
        /<link rel="icon"[^>]*>/,
        () => `<link rel="icon" href="/api/store/logo?v=${encodeURIComponent(logoVersion)}" />`
      )
    : page;
}
