// Modelos gratuitos (sem IA): gera 2 sites a partir dos dados do formulário e de um link do Pinterest.
(() => {
 const $ = id => document.getElementById(id);
 const root = $('freeModels');
 if (!root) return;
 const status = $('freeModelsStatus'), out = $('freeModelsOut'), btn = $('freeModelsGo');
 const val = id => ($(id)?.value || '').trim();
 const token = () => { try { return JSON.parse(sessionStorage.getItem('prospect_publisher_session_v1') || 'null')?.access_token || ''; } catch { return ''; } };
 const say = text => { status.textContent = text; };

 function download(name, html) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([html], {type: 'text/html;charset=utf-8'}));
  a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
 }
 function card(model, company) {
  const box = document.createElement('article'); box.className = 'proposal-card';
  const h = document.createElement('h3'); h.textContent = model.label;
  const wrap = document.createElement('div'); wrap.className = 'proposal-preview';
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', ''); frame.setAttribute('referrerpolicy', 'no-referrer'); frame.title = 'Prévia ' + model.label;
  frame.srcdoc = model.html; frame.style.cssText = 'width:100%;height:420px;border:0;background:#fff';
  wrap.append(frame);
  const b = document.createElement('button'); b.type = 'button'; b.className = 'button secondary'; b.textContent = 'Baixar HTML';
  const slug = (company || 'site').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'site';
  b.addEventListener('click', () => download(slug + '-' + model.id + '.html', model.html));
  box.append(h, wrap, b);
  return box;
 }

 btn.addEventListener('click', async () => {
  const name = val('studioCompany'), category = val('studioSegment');
  if (!name || !category) return say('Preencha empresa e segmento no formulário acima.');
  const t = token();
  if (!t) return say('Entre na sua conta para gerar os modelos.');
  const pin = val('freeModelsPin');
  const services = val('studioServices').split(/\r?\n/).map(s => s.split('|')[0].trim()).filter(Boolean).slice(0, 4);
  const company = {name, category, city: val('studioCity'), address: val('studioAddress'), phone: val('studioPhone'),
   whatsapp: val('studioWhatsApp').replace(/\D/g, ''), email: val('studioEmail'), description: val('studioSummary'), services};
  btn.disabled = true; out.replaceChildren(); say('Gerando os modelos…');
  try {
   const r = await fetch('/api/site-models', {method: 'POST', headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + t},
    body: JSON.stringify({company, pinterestUrl: pin || undefined})});
   const j = await r.json().catch(() => ({}));
   if (!r.ok) throw new Error(j.error || 'Não foi possível gerar agora.');
   out.replaceChildren(...j.models.map(m => card(m, name)));
   say(j.reference ? (j.reference.title ? 'Referência lida: ' + j.reference.title : 'Link do Pinterest aceito; o pin não trouxe texto, então o estilo padrão foi usado.') : 'Modelos gerados com o estilo padrão. Cole um link do Pinterest para guiar o estilo.');
  } catch (e) { say(e.message); } finally { btn.disabled = false; }
 });
})();
