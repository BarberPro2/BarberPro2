const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const el = (tag, txt, cls) => { const e = document.createElement(tag); if (txt != null) e.textContent = txt; if (cls) e.className = cls; return e; };
const reais = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// datas (o banco guarda horário local, sem fuso)
const dataISO = (d = new Date()) => d.toLocaleDateString('en-CA');
const dataBR = s => s.slice(0, 10).split('-').reverse().join('/');
const horaDe = s => s.slice(11, 16);
const quando = s => `${dataBR(s)} às ${horaDe(s)}`;

// WhatsApp: guarda só os números
const digitos = s => String(s || '').replace(/\D/g, '');
const zapValido = s => /^\d{10,13}$/.test(digitos(s));
const linkZap = (tel, msg) => { const n = digitos(tel); return `https://wa.me/${n.length < 12 ? '55' : ''}${n}${msg ? '?text=' + encodeURIComponent(msg) : ''}`; };
const linkFora = (texto, href, cls) => { const a = el('a', texto, cls); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };

const linkSuporte = (msg, texto = 'Falar com o suporte', cls = 'botao leve') => linkFora(texto, linkZap(SUPORTE_ZAP, msg), cls);

// aviso flutuante: visível mesmo com a tela rolada
let tempoAviso;
function diz(t, fixo) {
  const a = $('#aviso'); a.textContent = t; clearTimeout(tempoAviso);
  if (!fixo) tempoAviso = setTimeout(() => a.textContent = '', 7000);
}
const traducoes = [
  ['sem_conflito', 'Esse barbeiro já tem cliente nesse horário.'],
  ['Invalid login credentials', 'E-mail ou senha incorretos.'],
  ['Email not confirmed', 'Confirme seu e-mail antes de entrar.'],
  ['User already registered', 'Esse e-mail já tem conta.'],
  ['rate limit', 'Muitas tentativas. Espere um pouco e tente de novo.'],
  ['Failed to fetch', 'Sem conexão. Confira a internet e tente de novo.'],
  ['should be different', 'A senha nova precisa ser diferente da antiga.']
];
const traduz = m => traducoes.find(([k]) => m.toLowerCase().includes(k.toLowerCase()))?.[1] || m;

// mostra o erro real e devolve os dados
const ok = ({ data, error, count }) => { if (error) { diz(traduz(error.message), true); throw error; } return count ?? data; };

// o Supabase devolve no máximo 1000 linhas por consulta: busca em páginas
async function tudo(consulta) {
  const linhas = [];
  for (let i = 0; ; i += 1000) {
    const parte = ok(await consulta().order('id').range(i, i + 999));
    linhas.push(...parte);
    if (parte.length < 1000) return linhas;
  }
}

// evita clique duplo e trata erros dos botões
async function ocupado(botao, fn) {
  if (botao.disabled) return;
  botao.disabled = true;
  try { await fn(); }
  catch (e) { diz(traduz(e.message || 'Algo deu errado.'), true); }
  finally { botao.disabled = false; }
}
const aoEnviar = (form, fn) => form.addEventListener('submit', e => { e.preventDefault(); ocupado(e.submitter || form.querySelector('button'), fn); });
addEventListener('unhandledrejection', e => diz(traduz(e.reason?.message || 'Algo deu errado.'), true));

let shop, assinatura;
const sairDaConta = async () => { await db.auth.signOut(); location.replace('login.html'); };

async function entrar(pagina) {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return location.replace('login.html'), false;
  const nav = el('nav');
  nav.append(el('b', 'BarberPro'));
  for (const [href, nome] of [['dashboard', 'Dashboard'], ['agenda', 'Agenda'], ['clientes', 'Clientes'], ['barbeiros', 'Barbeiros'], ['servicos', 'Serviços'], ['financeiro', 'Financeiro'], ['configuracoes', 'Configurações'], ['assinatura', 'Meu plano']]) {
    const a = el('a', nome, href === pagina ? 'atual' : ''); a.href = href + '.html'; nav.append(a);
    if (href === pagina) a.setAttribute('aria-current', 'page');
  }
  const sair = el('button', 'Sair', 'leve');
  sair.onclick = sairDaConta;
  nav.append(sair); document.body.prepend(nav);
  const atual = nav.querySelector('.atual');
  if (atual) nav.scrollLeft = atual.offsetLeft - nav.clientWidth / 2 + atual.clientWidth / 2;

  const admin = ok(await db.from('profiles').select('super_admin').eq('id', session.user.id).maybeSingle())?.super_admin;
  if (admin) { const a = el('a', 'Administrador'); a.href = 'admin.html'; nav.insertBefore(a, sair); }

  shop = ok(await db.from('barbershops').select('*, subscriptions(*)').eq('owner_id', session.user.id).maybeSingle());
  if (!shop) {
    if (admin) return location.replace('admin.html'), false;
    return diz('Esta conta não tem barbearia. Saia e crie uma com outro e-mail.', true), false;
  }
  assinatura = [].concat(shop.subscriptions)[0];
  if (!assinatura) {
    diz('Assinatura não encontrada.', true);
    $('#aviso').append(' ', linkSuporte(`Olá! A assinatura da barbearia ${shop.nome} não aparece no BarberPro.`));
    return false;
  }
  $('#plano').textContent = `${shop.nome} | ${assinatura.plan_id} (${assinatura.status}) até ${dataBR(assinatura.vence_em)}`;
  const dias = Math.round((new Date(assinatura.vence_em + 'T00:00') - new Date(dataISO() + 'T00:00')) / 864e5);
  const travado = !admin && (assinatura.status === 'suspensa' || dias < -TOLERANCIA_DIAS);
  if (travado) {
    if (pagina !== 'assinatura') return location.replace('assinatura.html'), false;
    nav.querySelectorAll('a:not(.atual)').forEach(a => a.remove());
  }
  const alerta = assinatura.status === 'suspensa' ? 'Sua assinatura está suspensa. Fale com o suporte.'
    : travado ? 'Seu plano venceu e o painel está bloqueado. Renove para liberar. Seus dados continuam guardados.'
    : dias < 0 ? 'Seu plano venceu. Fale com o suporte para renovar.'
    : dias <= 5 ? `Seu plano vence ${dias === 0 ? 'hoje' : `em ${dias} dia(s)`}.` : '';
  if (alerta) {
    const p = el('p', alerta + ' ', 'alerta');
    p.append(linkSuporte(`Olá! Quero renovar o plano ${assinatura.plan_id} da barbearia ${shop.nome}.`));
    $('#plano').after(p);
  }
  return true;
}
