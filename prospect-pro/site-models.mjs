// Gerador gratuito de modelos de site (sem IA externa, sem API paga).
// Entrada: dados reais da empresa + referência opcional do Pinterest (link).
// Saída: 2 páginas HTML estáticas (sem script), compatíveis com a CSP das prévias.
// Regra: só usa dados informados. Nada de avaliações, números ou parceiros inventados.

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const digits = v => String(v ?? '').replace(/\D/g, '');
const hex = v => /^#[0-9a-f]{6}$/i.test(v) ? v : '';

// Palavras do título/descrição do pin → ajustes de estilo. Tudo local e determinístico.
const styleRules = [
  [/dark|escuro|preto|black|noir|neon|tech|tecnolog/i, {theme: 'dark'}],
  [/light|claro|branco|clean|minimal|minimalista|white/i, {theme: 'light'}],
  [/luxo|luxury|premium|elegan|gold|dourad/i, {accent: '#c9a24b', radius: 'soft'}],
  [/natur|verde|green|eco|organic|orgân/i, {accent: '#3f8f5f'}],
  [/rosa|pink|feminin|beauty|beleza|soft/i, {accent: '#c9788e'}],
  [/azul|blue|corporat|business|empres/i, {accent: '#438cf1'}],
  [/laranja|orange|energia|vibrant|colorful|colorido/i, {accent: '#f08a24'}],
  [/bold|impact|forte|urban|street/i, {radius: 'sharp'}]
];

export function pinterestRef(raw) {
  let url;
  try { url = new URL(String(raw || '').trim()); } catch { return null; }
  const hostOk = /^(?:[a-z]{2,3}\.|www\.)?pinterest\.(?:com|com\.br|pt|es|fr|de|it|co\.uk)$/i.test(url.hostname) || url.hostname === 'pin.it';
  if (url.protocol !== 'https:' || !hostOk || url.username || url.password) return null;
  return {url: url.origin + url.pathname, kind: /\/pin\//.test(url.pathname) ? 'pin' : 'board'};
}

// Busca só o título/descrição públicos do pin via oEmbed oficial. Falha em silêncio.
export async function readPinterestMeta(ref, fetcher = fetch) {
  if (!ref || ref.kind !== 'pin') return {title: '', description: ''};
  try {
    const endpoint = 'https://www.pinterest.com/oembed.json?url=' + encodeURIComponent(ref.url);
    const r = await fetcher(endpoint, {redirect: 'error', signal: AbortSignal.timeout(5000), headers: {Accept: 'application/json'}});
    if (!r.ok) return {title: '', description: ''};
    const j = await r.json();
    return {title: clean(j.title, 200), description: clean(j.description || j.author_name, 300)};
  } catch { return {title: '', description: ''}; }
}

export function styleFromReference(meta = {}, overrides = {}) {
  const text = [meta.title, meta.description, overrides.keywords].filter(Boolean).join(' ');
  const out = {};
  for (const [rule, patch] of styleRules) if (rule.test(text)) Object.assign(out, patch);
  if (hex(overrides.accent)) out.accent = overrides.accent;
  return out;
}

function normalize(c = {}) {
  const services = (Array.isArray(c.services) ? c.services : String(c.services || '').split(/[|\n;]/))
    .map(s => clean(s, 80)).filter(Boolean).slice(0, 4);
  const name = clean(c.name, 80) || 'Sua empresa';
  const whatsapp = digits(c.whatsapp || c.phone);
  return {
    name, category: clean(c.category || c.industry, 80), city: clean(c.city, 60),
    address: clean(c.address, 160), phone: clean(c.phone, 30), email: /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(c.email || '') ? c.email : '',
    whatsapp: whatsapp.length >= 10 && whatsapp.length <= 15 ? (whatsapp.length <= 11 ? '55' + whatsapp : whatsapp) : '',
    description: clean(c.description, 240), services
  };
}

const iconPaths = [
  '<path d="M4 20V10m6 10V4m6 16v-7m6 7H2"/>',
  '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',
  '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8M12 18v3"/>',
  '<path d="M12 2l3 6 6 1-4.500 4.500L18 20l-6-3-6 3 1.500-6.500L3 9l6-1z"/>'
];
const icon = (i, color) => '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="' + color + '" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + iconPaths[i % 4] + '</svg>';

function contacts(c) {
  const out = [];
  if (c.whatsapp) out.push(['WhatsApp', 'https://wa.me/' + c.whatsapp]);
  if (c.phone) out.push([c.phone, 'tel:' + digits(c.phone)]);
  if (c.email) out.push([c.email, 'mailto:' + c.email]);
  return out;
}
const cta = c => c.whatsapp ? 'https://wa.me/' + c.whatsapp : c.email ? 'mailto:' + c.email : c.phone ? 'tel:' + digits(c.phone) : '#contato';

function page({title, desc, css, body}) {
  return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title><meta name="description" content="' + esc(desc) + '"><style>' + css + '</style></head><body>' + body + '</body></html>';
}

const baseCss = '*{box-sizing:border-box;margin:0}html{scroll-behavior:smooth}body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--tx);line-height:1.55;-webkit-font-smoothing:antialiased}a{color:inherit;text-decoration:none}.w{width:min(1200px,90%);margin-inline:auto}a:focus-visible{outline:2px solid var(--ac);outline-offset:3px}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}';

function darkAgency(c, st) {
  const ac = st.accent || '#e4bb00', bl = '#438cf1';
  const r = st.radius === 'sharp' ? '4px' : '8px';
  const initial = esc(c.name.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().match(/[A-Z0-9]/)?.[0] || '•');
  const svc = c.services.length ? c.services : [c.category || 'Atendimento'];
  const caps = svc.map((s, i) => '<article class="cap"><div class="cap__top" style="background:' + ['#d8c4a4', '#e9edf2', '#d9d4c3', '#dfe7f3'][i % 4] + '"><svg viewBox="0 0 120 60" width="100%" height="100%" aria-hidden="true"><circle cx="60" cy="34" r="20" fill="' + [bl, ac, '#334155', bl][i % 4] + '" opacity=".85"/></svg></div><span class="cap__ic" style="background:' + ac + '">' + icon(i, '#0c1420') + '</span><div class="cap__b"><h3>' + esc(s) + '</h3><p>Fale com ' + esc(c.name) + ' para saber como funciona.</p></div><a class="cap__go" href="' + esc(cta(c)) + '" aria-label="Falar sobre ' + esc(s) + '">→</a></article>').join('');
  const links = contacts(c).map(([t, h]) => '<li><a href="' + esc(h) + '">' + esc(t) + '</a></li>').join('');
  const css = baseCss + ':root{--bg:#0c1420;--tx:#f4f6fa;--mu:#b0b9c9;--sf:#102238;--sf2:#09264d;--bd:#20334c;--ac:' + ac + ';--bl:' + bl + ';--r:' + r + '}' +
    'header{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:22px 0}.logo{font-weight:700;font-size:21px}.btn{display:inline-flex;align-items:center;min-height:46px;padding:0 22px;background:var(--bl);color:#fff;border-radius:var(--r);font-weight:600;font-size:14px;letter-spacing:.03em;text-transform:uppercase}' +
    '.hero{background:radial-gradient(ellipse at 76% 48%,rgba(35,104,216,.42),rgba(7,35,75,.24) 28%,transparent 58%),linear-gradient(120deg,#07162c,#030a15 65%,#07162c)}.hero .w{display:grid;grid-template-columns:1.1fr .9fr;gap:32px;align-items:center;min-height:520px;padding-bottom:40px}' +
    '.eyebrow{color:var(--mu);font-size:13px}h1{font-size:clamp(34px,4.6vw,60px);line-height:1.07;letter-spacing:-.03em;margin:14px 0 18px}h1 span{color:var(--bl);display:block}.lead{color:var(--mu);max-width:48ch;margin-bottom:26px}' +
    '.mono{justify-self:center;width:min(340px,80%);aspect-ratio:1;border-radius:50%;display:grid;place-items:center;font-size:140px;font-weight:700;color:#fff;background:radial-gradient(circle,#1b4a96,#0b2a5a 70%);box-shadow:0 0 90px rgba(35,104,216,.45)}' +
    '.band{background:#000;padding:30px 0;text-align:center}.band p{font-weight:600;margin-bottom:14px}.band ul{display:flex;flex-wrap:wrap;gap:12px 36px;justify-content:center;list-style:none;color:var(--mu);font-weight:600}' +
    '.about{padding:80px 0;background:linear-gradient(135deg,#111f30,#0c1420 65%)}h2{font-size:clamp(28px,3.6vw,42px);line-height:1.15;letter-spacing:-.02em}.bento{display:grid;gap:20px;margin-top:36px;grid-template-columns:1fr 1fr}.card{background:var(--sf);border-radius:20px;padding:30px}.card.blue{background:var(--sf2)}.card h3{font-size:26px;margin-bottom:10px}.card p{color:var(--mu)}' +
    '.svc{padding:80px 0;background:linear-gradient(180deg,#0c1420,#000)}.caps{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:20px;margin-top:40px}.cap{position:relative;background:var(--sf2);border-radius:999px 999px 120px 120px;overflow:visible;display:flex;flex-direction:column;min-height:440px;transition:transform .3s}.cap:hover{transform:translateY(-4px)}.cap__top{border-radius:999px 999px 0 0;height:190px;overflow:hidden}.cap__ic{position:absolute;top:190px;left:50%;transform:translate(-50%,-50%);width:58px;height:58px;border-radius:50%;display:grid;place-items:center}.cap__b{padding:50px 26px 70px;text-align:center}.cap__b h3{font-size:19px;margin-bottom:8px}.cap__b p{color:var(--mu);font-size:14px}.cap__go{position:absolute;bottom:-14px;left:50%;transform:translateX(-50%);width:46px;height:46px;border-radius:50%;background:var(--bl);display:grid;place-items:center;font-size:20px}' +
    'footer{padding:34px 0;border-top:1px solid var(--bd);color:var(--mu);font-size:14px}footer .w{display:flex;flex-wrap:wrap;gap:18px 40px;justify-content:space-between}footer ul{display:flex;flex-wrap:wrap;gap:14px 22px;list-style:none}footer a:hover{color:#fff}' +
    '@media(max-width:820px){.hero .w{grid-template-columns:1fr}.mono{font-size:96px;width:220px}.bento{grid-template-columns:1fr}}';
  const body = '<header class="w"><a class="logo" href="#">' + esc(c.name) + '</a><a class="btn" href="' + esc(cta(c)) + '">Começar agora</a></header>' +
    '<section class="hero"><div class="w"><div><p class="eyebrow">Bem-vindo à ' + esc(c.name) + '</p><h1><span>' + esc(c.category || 'Atendimento profissional') + '</span>' + (c.city ? 'em ' + esc(c.city) : 'feito para você') + '.</h1><p class="lead">' + esc(c.description || 'Conheça nossos serviços e fale diretamente com a equipe.') + '</p><a class="btn" href="' + esc(cta(c)) + '">Falar com a equipe</a></div><div class="mono" aria-hidden="true">' + initial + '</div></div></section>' +
    (c.services.length ? '<section class="band"><p>O que oferecemos</p><ul>' + c.services.map(s => '<li>' + esc(s) + '</li>').join('') + '</ul></section>' : '') +
    '<section class="about" id="sobre"><div class="w"><p class="eyebrow">Sobre</p><h2>' + esc(c.name) + '</h2><div class="bento"><div class="card"><h3>Atendimento</h3><p>' + esc(c.description || 'Entre em contato para conhecer como podemos ajudar.') + '</p></div><div class="card blue"><h3>Onde estamos</h3><p>' + esc(c.address || c.city || 'Consulte a localização pelo contato.') + '</p></div></div></div></section>' +
    '<section class="svc" id="servicos"><div class="w"><p class="eyebrow">Serviços</p><h2>Nossos serviços</h2><div class="caps">' + caps + '</div></div></section>' +
    '<footer id="contato"><div class="w"><span>© ' + new Date().getFullYear() + ' ' + esc(c.name) + (c.address ? ' · ' + esc(c.address) : '') + '</span><ul>' + links + '</ul></div></footer>';
  return page({title: c.name + (c.category ? ' | ' + c.category : ''), desc: c.description || c.name, css, body});
}

function lightEditorial(c, st) {
  const ac = st.accent || '#1f5f4a';
  const r = st.radius === 'sharp' ? '4px' : '16px';
  const svc = (c.services.length ? c.services : [c.category || 'Atendimento']).map((s, i) => '<li><span>' + String(i + 1).padStart(2, '0') + '</span><div><h3>' + esc(s) + '</h3></div></li>').join('');
  const links = contacts(c).map(([t, h]) => '<a class="lk" href="' + esc(h) + '">' + esc(t) + '</a>').join('');
  const css = baseCss + ':root{--bg:#f7f4ee;--tx:#1d2420;--mu:#5d6862;--ac:' + ac + ';--r:' + r + '}' +
    'header{display:flex;justify-content:space-between;align-items:center;padding:24px 0;border-bottom:1px solid #ddd6c8}.logo{font-family:Georgia,serif;font-size:24px;font-weight:700}.btn{display:inline-flex;align-items:center;min-height:46px;padding:0 24px;background:var(--ac);color:#fff;border-radius:999px;font-weight:600}' +
    '.hero{padding:90px 0 70px;display:grid;grid-template-columns:1.2fr .8fr;gap:40px;align-items:end}.eyebrow{text-transform:uppercase;letter-spacing:.14em;font-size:12px;color:var(--ac);font-weight:700}h1{font-family:Georgia,serif;font-size:clamp(38px,5.4vw,72px);line-height:1.04;letter-spacing:-.02em;margin:16px 0 22px}.lead{color:var(--mu);max-width:50ch;margin-bottom:28px}' +
    '.panel{background:#fff;border:1px solid #e3dccd;border-radius:var(--r);padding:28px}.panel h2{font-family:Georgia,serif;font-size:22px;margin-bottom:12px}.panel p{color:var(--mu);margin-bottom:6px}.lk{display:block;padding:10px 0;border-top:1px solid #eee6d6;font-weight:600}' +
    '.list{padding:70px 0;border-top:1px solid #ddd6c8}.list h2{font-family:Georgia,serif;font-size:clamp(28px,3.6vw,44px);margin-bottom:28px}.list ul{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px}.list li{display:flex;gap:18px;background:#fff;border:1px solid #e3dccd;border-radius:var(--r);padding:26px}.list span{font-family:Georgia,serif;font-size:30px;color:var(--ac)}.list h3{font-size:19px}' +
    'footer{padding:30px 0;border-top:1px solid #ddd6c8;color:var(--mu);font-size:14px}@media(max-width:820px){.hero{grid-template-columns:1fr;padding:50px 0}}';
  const body = '<div class="w"><header><a class="logo" href="#">' + esc(c.name) + '</a><a class="btn" href="' + esc(cta(c)) + '">Entrar em contato</a></header>' +
    '<section class="hero"><div><p class="eyebrow">' + esc(c.category || 'Atendimento') + (c.city ? ' · ' + esc(c.city) : '') + '</p><h1>' + esc(c.name) + '</h1><p class="lead">' + esc(c.description || 'Conheça nossos serviços e fale diretamente com a equipe.') + '</p><a class="btn" href="' + esc(cta(c)) + '">Falar agora</a></div>' +
    '<aside class="panel" id="contato"><h2>Contato</h2>' + (c.address ? '<p>' + esc(c.address) + '</p>' : '') + links + '</aside></section>' +
    '<section class="list" id="servicos"><h2>Serviços</h2><ul>' + svc + '</ul></section>' +
    '<footer>© ' + new Date().getFullYear() + ' ' + esc(c.name) + '</footer></div>';
  return page({title: c.name + (c.category ? ' | ' + c.category : ''), desc: c.description || c.name, css, body});
}

export function buildSiteModels(company, {meta = {}, overrides = {}} = {}) {
  const c = normalize(company);
  const st = styleFromReference(meta, overrides);
  return [
    {id: 'dark-agency', label: 'Dark Agency', html: darkAgency(c, st)},
    {id: 'light-editorial', label: 'Editorial claro', html: lightEditorial(c, st)}
  ];
}
