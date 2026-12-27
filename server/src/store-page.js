const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

// Google dan pratinjau tautan membaca HTML dari server, jadi identitas toko harus sudah ada di sini.
export function storePage(html, store, siteUrl = '') {
  const { storeName, storeIntro, contactAddress, contactPhone, contactEmail, logoVersion } = store;
  if (!storeName) return html;
  const name = escapeHtml(storeName);
  const title = `${name} | Servis HP dan laptop`;
  const about = `Servis HP dan laptop di ${storeName}. ${storeIntro}${contactAddress ? ` Alamat: ${contactAddress}` : ''}`;
  const url = siteUrl.replace(/\/+$/, '');
  const logo = logoVersion && `/api/store/logo?v=${encodeURIComponent(logoVersion)}`;
  // Hanya yang sudah diisi toko. JSON.stringify membuang nilai undefined.
  const business = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: storeName,
    description: storeIntro,
    url: url ? `${url}/` : undefined,
    telephone: contactPhone || undefined,
    email: contactEmail || undefined,
    address: contactAddress || undefined,
    logo: url && logo ? url + logo : undefined,
    image: url && logo ? url + logo : undefined,
  };
  const head = [
    '<meta property="og:type" content="website" />',
    '<meta property="og:locale" content="id_ID" />',
    '<meta name="twitter:card" content="summary" />',
    url && `<link rel="canonical" href="${escapeHtml(url)}/" />`,
    url && `<meta property="og:url" content="${escapeHtml(url)}/" />`,
    url && logo && `<meta property="og:image" content="${escapeHtml(url + logo)}" />`,
    `<script type="application/ld+json">${JSON.stringify(business).replace(/</g, '\\u003c')}</script>`,
  ].filter(Boolean);
  const page = html
    .replace(/<title>[^<]*/, () => `<title>${title}`)
    .replace(/(property="og:title" content=")[^"]*/, (_all, start) => start + title)
    .replace(/(property="og:site_name" content=")[^"]*/, (_all, start) => start + name)
    .replace(/((?:name="|property="og:)description" content=")[^"]*/g, (_all, start) => start + escapeHtml(about))
    .replace('</head>', () => `  ${head.join('\n    ')}\n  </head>`);
  return logo ? page.replace(/<link rel="icon"[^>]*>/, () => `<link rel="icon" href="${logo}" />`) : page;
}
