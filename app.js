// =====================================================
//  BLOG LETRAS CAMPUS III — lógica do site
//  Site público: qualquer pessoa vê e envia materiais;
//  só administradores têm senha (mural, moderação e integrantes).
// =====================================================
(() => {
  'use strict';

  const CFG = window.APP_CONFIG || {};
  const SITE = CFG.SITE_NAME || 'Blog letras campus III';
  const BUCKET = 'materiais';
  const VISITOR_STORAGE_KEY = 'blc3-visitor-identity-v1';
  const MB = 1024 * 1024;
  const MAX_FILE = 25 * MB;
  const MAX_COVER = 5 * MB;
  const FILE_EXT = ['pdf', 'zip', 'rar', '7z', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'txt',
    'png', 'jpg', 'jpeg', 'gif', 'webp', 'mp4', 'webm', 'mp3'];
  const COVER_EXT = ['png', 'jpg', 'jpeg', 'webp', 'gif'];

  // ---------- Utilidades ----------
  const $ = (sel, root = document) => (root ? root.querySelector(sel) : null);
  const $$ = (sel, root = document) => (root ? Array.from(root.querySelectorAll(sel)) : []);

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  function safeUrl(u) {
    try {
      const raw = String(u || '').trim();
      if (!raw) return null;
      const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      const x = new URL(withProto);
      return x.protocol === 'http:' || x.protocol === 'https:' ? x.href : null;
    } catch (_) {
      return null;
    }
  }

  const getExt = (name) => {
    const cleanName = String(name || '');
    return cleanName.includes('.') ? cleanName.split('.').pop().toLowerCase() : '';
  };

  function safeFileName(name) {
    const raw = String(name || 'arquivo');
    const dot = raw.lastIndexOf('.');
    const base = dot > 0 ? raw.slice(0, dot) : raw;
    const ext = dot > 0 ? raw.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]+/g, '') : '';
    const clean = base
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'arquivo';
    return ext ? `${clean}.${ext}` : clean;
  }

  function fmtSize(bytes) {
    if (bytes === null || bytes === undefined || Number.isNaN(Number(bytes))) return '';
    const n = Number(bytes);
    if (n < 1024) return `${n} B`;
    if (n < MB) return `${(n / 1024).toFixed(0)} KB`;
    return `${(n / MB).toFixed(1).replace('.', ',')} MB`;
  }

  function parseDateSafe(iso) {
    if (!iso) return null;
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function fmtDate(iso) {
    const d = parseDateSafe(iso);
    return d ? d.toLocaleDateString('pt-BR') : '—';
  }

  function fmtDateTime(iso) {
    const d = parseDateSafe(iso);
    if (!d) return '—';
    const date = d.toLocaleDateString('pt-BR');
    const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return `${date} às ${time}`;
  }

  function formatPhone(raw) {
    const digits = String(raw || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    return String(raw).trim();
  }

  function whatsappUrl(raw) {
    let digits = String(raw || '').replace(/\D/g, '');
    if (digits.length < 10) return null;
    if (!digits.startsWith('55') && (digits.length === 10 || digits.length === 11)) {
      digits = `55${digits}`;
    }
    return `https://wa.me/${digits}`;
  }

  function initials(name) {
    const parts = String(name || 'A').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'A';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }

  function formatSupabaseError(err) {
    if (!err) return 'Erro desconhecido.';
    if (typeof err === 'string') return err;
    const parts = [err.message, err.details, err.hint, err.error_description].filter(Boolean);
    if (parts.length) return parts.join(' — ');
    try { return JSON.stringify(err); } catch (_) { return 'Erro ao comunicar com o servidor.'; }
  }

  function getSavedVisitorIdentity() {
    try {
      const raw = localStorage.getItem(VISITOR_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.email ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function saveVisitorIdentityLocally(info) {
    try {
      if (!info || !info.email) return;
      localStorage.setItem(VISITOR_STORAGE_KEY, JSON.stringify(info));
    } catch (_) {}
  }

  let toastTimer;
  function toast(msg, type = 'info') {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.className = `toast show ${type}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 4200);
  }

  async function copyToClipboard(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  // ---------- Ícones e categorias ----------
  const ICON_PATHS = {
    jogos: '<rect x="2.5" y="7" width="19" height="11" rx="4"/><path d="M7 10.5v4M5 12.5h4"/><circle cx="15.5" cy="11.5" r=".7"/><circle cx="18" cy="13.5" r=".7"/>',
    estagio: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><path d="M2 13h20"/>',
    enade: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
    extensao: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    pesquisa: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/><path d="M11 8v6M8 11h6"/>',
    eventos: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/>',
    publicacoes: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
    tcc: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/><path d="M22 10v6"/>',
    download: '<path d="M12 3v12m0 0 4-4m-4 4-4-4"/><path d="M5 20h14"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m22 7-10 6L2 7"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  };
  const icon = (name) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;

  const CATS = {
    pesquisa: { label: 'Pesquisa', action: 'Abrir' },
    extensao: { label: 'Extensão', action: 'Acessar' },
    estagio: { label: 'Estágio', action: 'Abrir' },
    tcc: { label: 'TCC', action: 'Abrir TCC' },
    enade: { label: 'Enade', action: 'Acessar' },
    eventos: { label: 'Eventos', action: 'Acessar' },
    publicacoes: { label: 'Publicações', action: 'Ler' },
    jogos: { label: 'Jogos', action: 'Jogar' },
  };

  const PAGES = {
    home: { eyebrow: 'Campus III · Letras', title: 'Tudo em um só lugar', sub: 'Avisos e materiais compartilhados pelo Blog de Letras Campus III.' },
    pesquisa: { eyebrow: 'Categoria', title: 'Pesquisa', sub: 'Artigos, iniciação científica, grupos de estudo e levantamentos bibliográficos.' },
    extensao: { eyebrow: 'Categoria', title: 'Extensão', sub: 'Projetos de extensão, oficinas e ações comunitárias do curso.' },
    estagio: { eyebrow: 'Categoria', title: 'Estágio', sub: 'Relatórios, fichas, orientações e materiais de estágio supervisionado.' },
    tcc: { eyebrow: 'Trabalho de Conclusão de Curso', title: 'TCC', sub: 'Anteprojetos, monografias, apresentações, códigos e referências de TCC.' },
    enade: { eyebrow: 'Categoria', title: 'Enade', sub: 'Provas anteriores, simulados, resumos e guias de preparação para o Enade.' },
    eventos: { eyebrow: 'Categoria', title: 'Eventos', sub: 'Semanas acadêmicas, congressos, palestras, programações e inscrições.' },
    publicacoes: { eyebrow: 'Categoria', title: 'Publicações', sub: 'Artigos, livros, capítulos, revistas, anais e produções da comunidade de Letras.' },
    jogos: { eyebrow: 'Categoria', title: 'Jogos', sub: 'Jogos criados pelos alunos. Jogue online ou baixe.' },
  };
  const ROUTES = ['home', ...Object.keys(CATS), 'integrantes', 'moderacao', 'enviar', 'sobre'];
  const LIST_ROUTES = ['home', ...Object.keys(CATS)];

  // ---------- Estado ----------
  const state = {
    user: null,
    profile: null,
    allProfiles: [],
    visitorIdentities: [],
    usersLoaded: false,
    posts: [],
    pendingPosts: [],
    notices: [],
    noticesExpanded: false,
    covers: {},
    loaded: false,
    pendingLoaded: false,
    noticesLoaded: false,
    filters: { q: '', sort: 'recent', cat: 'all' },
    memberFilters: { q: '', sort: 'az', tab: 'all' },
  };

  const isAdmin = () => Boolean(state.profile && state.profile.role === 'admin' && state.profile.approved);
  const canDelete = () => isAdmin();

  // ---------- Telas ----------
  const screens = {
    splash: $('#splash'),
    auth: $('#auth-view'),
    app: $('#app'),
  };
  function showScreen(name) {
    Object.entries(screens).forEach(([key, el]) => {
      if (el) el.hidden = key !== name;
    });
  }

  document.title = SITE;
  $$('[data-site-name]').forEach((n) => { n.textContent = SITE; });
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // ---------- Botões flutuantes (FAB) e barra de progresso ----------
  const fabTop = $('#fab-top');
  const fabUpload = $('#fab-upload');
  const scrollBar = $('#scroll-progress');

  function syncFabState(routeName) {
    if (fabUpload) fabUpload.classList.toggle('is-current', routeName === 'enviar');
  }

  function syncScrollUi() {
    const y = window.scrollY;
    if (fabTop) fabTop.classList.toggle('visible', y > 260);
    if (scrollBar) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(100, Math.max(0, (y / max) * 100)) : 0;
      scrollBar.style.width = `${pct}%`;
    }
  }

  if (fabTop) {
    fabTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }
  window.addEventListener('scroll', syncScrollUi, { passive: true });
  window.addEventListener('resize', syncScrollUi, { passive: true });

  // ---------- Verificação da configuração ----------
  if (!CFG.SUPABASE_URL || !CFG.SUPABASE_KEY || !window.supabase) {
    showScreen(null);
    if (screens.splash) {
      screens.splash.hidden = false;
      screens.splash.innerHTML = '<p>Não foi possível carregar o site. Verifique sua conexão e recarregue a página.</p>';
    }
    return;
  }

  const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_KEY);

  // ---------- Tema ----------
  const themeBtn = $('#theme-btn');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const html = document.documentElement;
      const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      html.setAttribute('data-theme', next);
      try { localStorage.setItem('blc3-theme', next); } catch (_) {}
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', next === 'dark' ? '#07080c' : '#f3f5f9');
    });
  }

  // ---------- Menu mobile ----------
  const nav = $('#nav');
  const menuBtn = $('#menu-btn');
  function closeMenu() {
    if (nav) nav.classList.remove('open');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
  }
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
  }

  // ---------- Login ADM / Sair ----------
  $$('.toggle-pass').forEach((cb) => cb.addEventListener('change', () => {
    const input = $('input[name="password"]', cb.closest('form'));
    if (input) input.type = cb.checked ? 'text' : 'password';
  }));

  function setError(form, msg) {
    const p = $('.form-error', form);
    if (!p) return;
    p.textContent = msg || '';
    p.hidden = !msg;
  }

  function setBusy(btn, on, label) {
    if (!btn) return;
    if (on) {
      btn.dataset.label = btn.textContent;
      btn.textContent = label;
    } else if (btn.dataset.label) {
      btn.textContent = btn.dataset.label;
    }
    btn.disabled = on;
  }

  function authMessage(error) {
    const m = ((error && error.message) || '').toLowerCase();
    if (m.includes('invalid login')) return 'E-mail ou senha incorretos.';
    if (m.includes('rate limit')) return 'Muitas tentativas. Aguarde um pouco e tente de novo.';
    if (m.includes('valid email') || m.includes('invalid email')) return 'Digite um e-mail válido.';
    return 'Não foi possível entrar. Tente novamente.';
  }

  const loginForm = $('#form-login');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.currentTarget;
      setError(f, '');
      const email = f.elements.email.value.trim();
      const password = f.elements.password.value;
      if (!email || !password) return setError(f, 'Preencha o e-mail e a senha.');
      const btn = $('button[type="submit"]', f);
      setBusy(btn, true, 'Entrando…');
      const { error } = await sb.auth.signInWithPassword({ email, password });
      setBusy(btn, false);
      if (error) setError(f, authMessage(error));
    });
  }

  const backToSiteLink = $('#back-to-site-link');
  if (backToSiteLink) {
    backToSiteLink.addEventListener('click', () => {
      showScreen('app');
    });
  }

  const logoutBtn = $('#logout-btn');
  function syncAuthActionButton() {
    if (!logoutBtn) return;
    logoutBtn.title = state.user ? 'Sair da conta' : 'Entrar como administrador';
    logoutBtn.setAttribute('aria-label', state.user ? 'Sair' : 'Entrar ADM');
  }
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      if (state.user) {
        await sb.auth.signOut();
      } else {
        showScreen('auth');
      }
    });
  }

  // ---------- Botões exclusivos de admin no topo ----------
  function updateAdminNav() {
    const navMod = $('#nav-mod');
    const navMembers = $('#nav-members');
    const badge = $('#mod-badge');
    const admin = isAdmin();
    if (navMembers) navMembers.hidden = !admin;
    if (!navMod || !badge) return;
    if (!admin) {
      navMod.hidden = true;
      badge.hidden = true;
      return;
    }
    navMod.hidden = false;
    const totalPending = state.pendingPosts.length;
    badge.textContent = String(totalPending);
    badge.hidden = totalPending === 0;
  }

  // ---------- Sessão / Modo Público ----------
  let currentUserId = null;
  let sessionQueue = Promise.resolve();

  async function loadProfile(user) {
    for (let i = 0; i < 3; i += 1) {
      const { data } = await sb.from('profiles')
        .select('name, role, approved, email, phone')
        .eq('id', user.id)
        .maybeSingle();
      if (data) return data;
      await new Promise((r) => setTimeout(r, 400));
    }
    return {
      name: (user.user_metadata && user.user_metadata.name) || user.email.split('@')[0],
      role: 'user',
      approved: false,
      email: user.email,
      phone: user.user_metadata?.phone || '',
    };
  }

  async function loadAllUsers(force = false) {
    if (!isAdmin() || (state.usersLoaded && !force)) return;
    const [profRes, visRes] = await Promise.all([
      sb.from('profiles')
        .select('id, name, email, phone, role, approved, created_at')
        .order('created_at', { ascending: false })
        .limit(500),
      sb.from('visitor_identities')
        .select('id, email, full_name, whatsapp, course, classroom, created_at, updated_at')
        .order('updated_at', { ascending: false })
        .limit(500),
    ]);
    if (!profRes.error && profRes.data) state.allProfiles = profRes.data;
    if (!visRes.error && visRes.data) state.visitorIdentities = visRes.data;
    state.usersLoaded = true;
  }

  async function handleSession(session) {
    if (!session) {
      currentUserId = null;
      state.user = null;
      state.profile = { name: 'Visitante', role: 'guest', approved: true };
      state.allProfiles = [];
      state.visitorIdentities = [];
      state.usersLoaded = false;
      state.pendingPosts = [];
      state.pendingLoaded = false;

      const userNameEl = $('#user-name');
      if (userNameEl) userNameEl.textContent = 'Visitante';
      const adminBadge = $('#admin-badge');
      if (adminBadge) adminBadge.hidden = true;
      syncAuthActionButton();
      updateAdminNav();
      showScreen('app');
      if (!location.hash || location.hash === '#') {
        history.replaceState(null, '', '#/home');
      }
      route();
      return;
    }

    if (currentUserId === session.user.id && state.user && state.profile) {
      state.user = session.user;
      syncAuthActionButton();
      return;
    }

    currentUserId = session.user.id;
    state.user = session.user;
    state.profile = await loadProfile(session.user);
    if (!state.profile) {
      state.profile = { name: session.user.email, role: 'user', approved: false };
    }

    if (!isAdmin()) {
      // Só administradores têm login: qualquer outra conta é desconectada.
      currentUserId = null;
      state.user = null;
      state.profile = null;
      await sb.auth.signOut();
      toast('Esta conta não tem acesso de administrador.', 'error');
      return;
    }

    const userNameEl = $('#user-name');
    if (userNameEl) userNameEl.textContent = state.profile.name || session.user.email;
    const adminBadge = $('#admin-badge');
    if (adminBadge) adminBadge.hidden = !isAdmin();
    syncAuthActionButton();
    updateAdminNav();

    if (isAdmin()) {
      await Promise.all([
        !state.pendingLoaded ? loadPendingPosts() : Promise.resolve(),
        loadAllUsers(true),
      ]);
      updateAdminNav();
    }

    showScreen('app');
    if (!location.hash || location.hash === '#') {
      history.replaceState(null, '', '#/home');
    }
    route();
  }

  sb.auth.onAuthStateChange((_event, session) => {
    sessionQueue = sessionQueue.then(() => handleSession(session)).catch((err) => {
      console.error('Erro na sessão:', err);
    });
  });

  setTimeout(() => {
    if (screens.splash && !screens.splash.hidden) {
      sb.auth.getSession().then(({ data }) => handleSession(data?.session || null));
    }
  }, 600);

  // ---------- Pasta Administrativa: Diretório de Integrantes ----------
  function renderMembersStats() {
    const statsEl = $('#members-stats');
    if (!statsEl) return;
    const admins = state.allProfiles.filter((u) => u.role === 'admin' && u.approved).length;
    const legacy = state.allProfiles.length - admins;
    const visitors = state.visitorIdentities.length;
    const total = state.allProfiles.length + visitors;

    statsEl.innerHTML = `
      <div class="stat-box"><strong>${total}</strong><span>Total na pasta</span></div>
      <div class="stat-box accent-2"><strong>${admins}</strong><span>Administradores</span></div>
      <div class="stat-box accent-1"><strong>${legacy}</strong><span>Cadastros antigos</span></div>
      <div class="stat-box"><strong>${visitors}</strong><span>Fichas de acesso</span></div>
    `;
  }

  function combinedDirectoryList() {
    const profileItems = state.allProfiles.map((u) => ({
      ...u,
      _kind: 'profile',
      display_name: u.name || 'Integrante',
      display_phone: u.phone || '',
      sort_date: u.created_at,
    }));

    const visitorItems = state.visitorIdentities.map((v) => ({
      ...v,
      _kind: 'visitor',
      role: 'visitor',
      approved: true,
      display_name: v.full_name || v.email || 'Visitante identificado',
      display_phone: v.whatsapp || '',
      sort_date: v.updated_at || v.created_at,
    }));

    return [...profileItems, ...visitorItems];
  }

  function filteredMembers() {
    const { q, sort, tab } = state.memberFilters;
    const term = q.trim().toLowerCase();
    const list = combinedDirectoryList().filter((u) => {
      if (tab === 'admin' && !(u._kind === 'profile' && u.role === 'admin' && u.approved)) return false;
      if (tab === 'legacy' && !(u._kind === 'profile' && !(u.role === 'admin' && u.approved))) return false;
      if (tab === 'visitors' && u._kind !== 'visitor') return false;
      if (!term) return true;
      return [u.display_name, u.email, u.display_phone, u.course, u.classroom]
        .some((v) => String(v || '').toLowerCase().includes(term));
    });

    if (sort === 'recent') {
      list.sort((a, b) => new Date(b.sort_date) - new Date(a.sort_date));
    } else if (sort === 'role') {
      const rank = (x) => (x.role === 'admin' ? 0 : (x._kind === 'profile' ? 1 : 2));
      list.sort((a, b) => {
        const diff = rank(a) - rank(b);
        if (diff !== 0) return diff;
        return String(a.display_name).localeCompare(String(b.display_name), 'pt-BR');
      });
    } else {
      list.sort((a, b) => String(a.display_name).localeCompare(String(b.display_name), 'pt-BR'));
    }
    return list;
  }

  function memberCardHtml(u) {
    const isVisitor = u._kind === 'visitor';
    const isAdm = !isVisitor && u.role === 'admin' && u.approved;
    const statusClass = isAdm ? 'is-admin' : '';
    const roleBadge = isVisitor
      ? '<span class="role-pill visitor">Ficha de acesso</span>'
      : isAdm
        ? '<span class="role-pill admin">Admin</span>'
        : '<span class="role-pill approved">Cadastro antigo</span>';

    const email = u.email ? String(u.email).trim() : '';
    const phone = u.display_phone ? formatPhone(u.display_phone) : '';
    const wa = phone ? whatsappUrl(phone) : null;
    const courseRoom = [u.course, u.classroom].filter(Boolean).join(' · ');

    return `
      <article class="member-card ${statusClass}">
        <div class="member-top">
          <div class="member-avatar" aria-hidden="true">${esc(initials(u.display_name))}</div>
          <div class="member-info">
            <h3 title="${esc(u.display_name)}">${esc(u.display_name)}</h3>
            <div class="member-badges">
              ${roleBadge}
              <span class="hint">${isVisitor ? 'atualizado em' : 'desde'} ${esc(fmtDate(u.sort_date))}</span>
            </div>
          </div>
        </div>

        <div class="member-contacts">
          <div class="contact-row">
            ${icon('mail')}
            <span title="${esc(email || 'Não informado')}">${esc(email || 'E-mail não informado')}</span>
          </div>
          <div class="contact-row">
            ${icon('phone')}
            <span>${esc(phone || 'WhatsApp/Celular não informado')}</span>
          </div>
          ${courseRoom ? `
            <div class="contact-row">
              ${icon('book')}
              <span title="${esc(courseRoom)}">${esc(courseRoom)}</span>
            </div>` : ''}
        </div>

        <div class="member-actions">
          ${wa ? `<a class="btn btn-sm btn-whatsapp" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">${icon('external')}WhatsApp</a>` : ''}
          ${phone ? `<button type="button" class="btn btn-sm" data-copy="${esc(phone)}" data-label="Celular">${icon('copy')}Celular</button>` : ''}
          ${email ? `<button type="button" class="btn btn-sm" data-copy="${esc(email)}" data-label="E-mail">${icon('copy')}E-mail</button>` : ''}
          ${isVisitor ? `<button type="button" class="btn btn-sm btn-danger btn-icon-only" data-delete-visitor="${esc(u.id)}" title="Remover ficha">${icon('x')}</button>` : ''}
        </div>
      </article>`;
  }

  function renderMembersGrid() {
    const grid = $('#members-grid');
    const count = $('#members-count');
    if (!grid) return;

    const list = filteredMembers();
    if (count) {
      count.hidden = list.length === 0;
      count.textContent = list.length === 1 ? '1 registro encontrado' : `${list.length} registros encontrados`;
    }

    if (list.length === 0) {
      grid.innerHTML = `
        <div class="empty">
          <h3>Nenhum registro encontrado</h3>
          <p>Ajuste o filtro ou busque por outro nome, e-mail, curso ou número.</p>
        </div>`;
      return;
    }

    grid.innerHTML = list.map(memberCardHtml).join('');
  }

  function renderMembers() {
    if (!isAdmin()) {
      location.hash = '#/home';
      return;
    }
    state.memberFilters = { q: '', sort: 'az', tab: 'all' };
    view.replaceChildren($('#tpl-members').content.cloneNode(true));

    const pills = $('#members-filter-pills');
    if (pills) {
      pills.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-mfilter]');
        if (!btn) return;
        state.memberFilters.tab = btn.dataset.mfilter;
        $$('#members-filter-pills .pill-btn').forEach((b) => b.classList.toggle('active', b === btn));
        renderMembersGrid();
      });
    }

    const memQ = $('#members-q');
    if (memQ) {
      memQ.addEventListener('input', (e) => {
        state.memberFilters.q = e.target.value;
        renderMembersGrid();
      });
    }

    const memSort = $('#members-sort');
    if (memSort) {
      memSort.addEventListener('change', (e) => {
        state.memberFilters.sort = e.target.value;
        renderMembersGrid();
      });
    }

    const memGrid = $('#members-grid');
    if (memGrid) {
      memGrid.addEventListener('click', async (e) => {
        const copyBtn = e.target.closest('[data-copy]');
        if (copyBtn) {
          const ok = await copyToClipboard(copyBtn.dataset.copy);
          toast(ok ? `${copyBtn.dataset.label} copiado!` : 'Não foi possível copiar.', ok ? 'success' : 'error');
          return;
        }
        const delVisBtn = e.target.closest('[data-delete-visitor]');
        if (delVisBtn) {
          const vid = delVisBtn.dataset.deleteVisitor;
          if (!window.confirm('Remover esta ficha de acesso da pasta?')) return;
          delVisBtn.disabled = true;
          const { error } = await sb.from('visitor_identities').delete().eq('id', vid);
          if (error) {
            delVisBtn.disabled = false;
            return toast('Não foi possível remover a ficha.', 'error');
          }
          state.visitorIdentities = state.visitorIdentities.filter((x) => x.id !== vid);
          renderMembersStats();
          renderMembersGrid();
          toast('Ficha removida.', 'success');
        }
      });
      memGrid.innerHTML = '<div class="skeleton"></div>'.repeat(3);
    }

    loadAllUsers(true).then(() => {
      if (view.dataset.route === 'integrantes') {
        renderMembersStats();
        renderMembersGrid();
      }
    });
  }

  // ---------- Dados: Mural de Avisos ----------
  async function loadNotices() {
    const { data, error } = await sb.from('notices').select('*')
      .order('pinned', { ascending: false })
      .order('updated_at', { ascending: false })
      .limit(50);
    if (error) {
      console.error(error);
      state.notices = [];
    } else {
      state.notices = data || [];
    }
    state.noticesLoaded = true;
  }

  function sortNotices() {
    state.notices.sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return new Date(b.updated_at) - new Date(a.updated_at);
    });
  }

  function openNoticeForm(notice = null) {
    if (!isAdmin()) return;
    const form = $('#notice-form');
    if (!form) return;
    setError(form, '');
    form.hidden = false;
    const titleEl = $('#notice-form-title');
    if (titleEl) titleEl.textContent = notice ? 'Editar aviso' : 'Novo aviso no mural';
    form.elements.id.value = notice ? notice.id : '';
    form.elements.title.value = notice ? notice.title : '';
    form.elements.content.value = notice ? notice.content : '';
    form.elements.link.value = notice && notice.link_url ? notice.link_url : '';
    form.elements.pinned.checked = Boolean(notice && notice.pinned);
    form.elements.title.focus();
  }

  function closeNoticeForm() {
    const form = $('#notice-form');
    if (!form) return;
    form.reset();
    form.elements.id.value = '';
    setError(form, '');
    form.hidden = true;
  }

  function renderBoard() {
    const section = $('#board-section');
    const listEl = $('#notices-list');
    const newBtn = $('#new-notice-btn');
    const moreWrap = $('#notices-more-wrap');
    const moreBtn = $('#notices-more-btn');
    if (!section || !listEl) return;

    const admin = isAdmin();
    if (newBtn) newBtn.hidden = !admin;

    if (!admin && state.notices.length === 0) {
      section.hidden = true;
      return;
    }

    section.hidden = false;
    sortNotices();

    if (state.notices.length === 0) {
      listEl.innerHTML = '<div class="notice-empty">Nenhum aviso publicado no mural ainda. Clique em <strong>+ Novo aviso</strong> para publicar o primeiro.</div>';
      if (moreWrap) moreWrap.hidden = true;
      return;
    }

    const pinned = state.notices.filter((n) => n.pinned);
    const regular = state.notices.filter((n) => !n.pinned);
    const maxRegular = 3;
    const visible = state.noticesExpanded
      ? state.notices
      : [...pinned, ...regular.slice(0, maxRegular)];
    const hiddenCount = state.notices.length - visible.length;

    if (moreWrap && moreBtn) {
      if (regular.length > maxRegular) {
        moreWrap.hidden = false;
        moreBtn.textContent = state.noticesExpanded
          ? 'Mostrar menos avisos'
          : `Ver mais ${hiddenCount} ${hiddenCount === 1 ? 'aviso' : 'avisos'}`;
      } else {
        moreWrap.hidden = true;
      }
    }

    listEl.innerHTML = visible.map((n) => {
      const link = n.link_url ? safeUrl(n.link_url) : null;
      return `
        <article class="notice-item${n.pinned ? ' pinned' : ''}">
          <div class="notice-top">
            <div class="notice-title-row">
              ${n.pinned ? '<span class="pin-tag">Fixado</span>' : ''}
              <h4>${esc(n.title)}</h4>
            </div>
            ${link ? `<a class="btn btn-sm" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${icon('external')}Abrir link</a>` : ''}
          </div>
          <p class="notice-body">${esc(n.content)}</p>
          <div class="notice-foot">
            <div class="notice-meta">
              <span>por ${esc(n.author_name || 'Admin')}</span>
              <span class="notice-updated">${icon('clock')}Atualizado em ${esc(fmtDateTime(n.updated_at))}</span>
            </div>
            ${admin ? `
              <div class="notice-actions">
                <button type="button" class="btn btn-sm" data-notice-action="edit" data-id="${esc(n.id)}">${icon('edit')}Editar</button>
                <button type="button" class="btn btn-sm btn-danger" data-notice-action="delete" data-id="${esc(n.id)}" aria-label="Excluir aviso ${esc(n.title)}" title="Excluir aviso">${icon('x')}Excluir</button>
              </div>` : ''}
          </div>
        </article>`;
    }).join('');
  }

  async function saveNotice(e) {
    e.preventDefault();
    if (!isAdmin() || !state.user) return toast('Apenas os administradores podem mexer no mural.', 'error');
    const form = e.currentTarget;
    setError(form, '');

    const id = form.elements.id.value.trim();
    const title = form.elements.title.value.trim();
    const content = form.elements.content.value.trim();
    const rawLink = form.elements.link.value.trim();
    const pinned = form.elements.pinned.checked;

    if (title.length < 2) return setError(form, 'Digite um título para o aviso.');
    if (content.length < 2) return setError(form, 'Escreva a mensagem do aviso.');
    const link = rawLink ? safeUrl(rawLink) : null;
    if (rawLink && !link) return setError(form, 'Digite um link válido começando com http:// ou https://.');

    const btn = $('button[type="submit"]', form);
    setBusy(btn, true, 'Salvando…');

    if (id) {
      const { data, error } = await sb.from('notices')
        .update({ title, content, link_url: link, pinned })
        .eq('id', id)
        .select('*')
        .maybeSingle();
      setBusy(btn, false);
      if (error || !data) return setError(form, 'Não foi possível atualizar o aviso.');
      state.notices = state.notices.map((x) => (x.id === id ? data : x));
      closeNoticeForm();
      renderBoard();
      toast('Aviso atualizado!', 'success');
    } else {
      const { data, error } = await sb.from('notices')
        .insert({
          user_id: state.user.id,
          author_name: state.profile?.name || 'Admin',
          title,
          content,
          link_url: link,
          pinned,
        })
        .select('*')
        .maybeSingle();
      setBusy(btn, false);
      if (error || !data) return setError(form, 'Não foi possível publicar o aviso.');
      state.notices.unshift(data);
      closeNoticeForm();
      renderBoard();
      toast('Aviso publicado no mural!', 'success');
    }
  }

  async function deleteNotice(id, btn) {
    if (!isAdmin()) return toast('Apenas os administradores podem excluir avisos.', 'error');
    const n = state.notices.find((x) => x.id === id);
    if (!n) return;
    if (!window.confirm(`Excluir o aviso "${n.title}"?`)) return;
    btn.disabled = true;
    const { data, error } = await sb.from('notices').delete().eq('id', id).select('id');
    if (error || !data || data.length === 0) {
      btn.disabled = false;
      return toast('Não foi possível excluir este aviso.', 'error');
    }
    state.notices = state.notices.filter((x) => x.id !== id);
    renderBoard();
    toast('Aviso excluído.', 'success');
  }

  // ---------- Dados: Materiais ----------
  function getCoverUrl(path) {
    const entry = state.covers[path];
    if (!entry) return null;
    if (typeof entry === 'string') return entry;
    return Date.now() < entry.expiresAt ? entry.url : null;
  }

  async function attachCovers(items) {
    const now = Date.now();
    const paths = items
      .map((p) => p.cover_path)
      .filter((path) => path && !getCoverUrl(path));
    if (!paths.length) return;
    const unique = [...new Set(paths)];
    const { data: signed } = await sb.storage.from(BUCKET).createSignedUrls(unique, 3600);
    (signed || []).forEach((s) => {
      if (s.signedUrl && !s.error) {
        state.covers[s.path] = { url: s.signedUrl, expiresAt: now + 3500 * 1000 };
      }
    });
  }

  async function loadPosts() {
    const { data, error } = await sb.from('posts').select('*')
      .eq('status', 'approved')
      .order('created_at', { ascending: false }).limit(500);
    if (error) {
      console.error(error);
      toast('Não foi possível carregar os materiais.', 'error');
      state.posts = [];
    } else {
      state.posts = data || [];
    }

    await attachCovers(state.posts);
    state.loaded = true;
  }

  async function loadPendingPosts() {
    if (!isAdmin()) {
      state.pendingPosts = [];
      state.pendingLoaded = true;
      updateAdminNav();
      return;
    }
    const { data, error } = await sb.from('posts').select('*')
      .eq('status', 'pending')
      .order('created_at', { ascending: false }).limit(500);
    if (error) {
      console.error(error);
      toast('Não foi possível carregar os envios pendentes.', 'error');
      state.pendingPosts = [];
    } else {
      state.pendingPosts = data || [];
    }

    await attachCovers(state.pendingPosts);
    state.pendingLoaded = true;
    updateAdminNav();
  }

  function findPostById(id) {
    return state.posts.find((x) => x.id === id) || state.pendingPosts.find((x) => x.id === id);
  }

  async function downloadPost(id, btn) {
    const p = findPostById(id);
    if (!p || !p.file_path) return;
    btn.disabled = true;
    const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(p.file_path, 120, { download: p.file_name || true });
    btn.disabled = false;
    if (error || !data || !data.signedUrl) return toast('Não foi possível baixar o arquivo.', 'error');
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  async function copyPostLink(id) {
    const p = findPostById(id);
    const link = p && p.link_url ? safeUrl(p.link_url) : null;
    if (!link) return toast('Este material não possui link externo.', 'error');
    const ok = await copyToClipboard(link);
    toast(ok ? 'Link copiado para a área de transferência!' : 'Não foi possível copiar o link.', ok ? 'success' : 'error');
  }

  async function approvePost(id, btn) {
    if (!isAdmin()) return toast('Apenas os administradores podem aprovar envios.', 'error');
    const p = state.pendingPosts.find((x) => x.id === id);
    if (!p) return;
    btn.disabled = true;
    const { data, error } = await sb.from('posts')
      .update({ status: 'approved' })
      .eq('id', id)
      .select('*')
      .maybeSingle();
    btn.disabled = false;
    if (error || !data) return toast('Não foi possível aprovar este material.', 'error');

    state.pendingPosts = state.pendingPosts.filter((x) => x.id !== id);
    if (!state.posts.some((x) => x.id === id)) state.posts.unshift(data);
    updateAdminNav();
    renderModerationGrid();
    toast('Material aprovado e publicado!', 'success');
  }

  async function deletePost(id, btn, fromModeration = false) {
    if (!canDelete()) return toast('Apenas os administradores podem excluir publicações.', 'error');
    const p = findPostById(id);
    if (!p) return;
    const msg = fromModeration
      ? `Recusar e excluir "${p.title}"? O arquivo será removido permanentemente.`
      : `Excluir "${p.title}"? Essa ação não pode ser desfeita.`;
    if (!window.confirm(msg)) return;
    btn.disabled = true;
    const { data, error } = await sb.from('posts').delete().eq('id', id).select('id');
    if (error || !data || data.length === 0) {
      btn.disabled = false;
      return toast('Você não tem permissão para excluir este item.', 'error');
    }
    const paths = [p.file_path, p.cover_path].filter(Boolean);
    if (paths.length) await sb.storage.from(BUCKET).remove(paths);
    state.posts = state.posts.filter((x) => x.id !== id);
    state.pendingPosts = state.pendingPosts.filter((x) => x.id !== id);
    updateAdminNav();
    if (fromModeration) renderModerationGrid();
    else renderGrid();
    toast(fromModeration ? 'Envio recusado e removido.' : 'Publicação excluída.', 'success');
  }

  // ---------- Editar material (apenas admins) ----------
  const editModal = $('#edit-modal');
  const editForm = $('#form-edit');
  let editingId = null;

  function openEdit(id) {
    if (!isAdmin()) return toast('Apenas os administradores podem editar publicações.', 'error');
    const p = findPostById(id);
    if (!p || !editModal || !editForm) return;
    editingId = id;
    const f = editForm.elements;
    f.category.innerHTML = Object.entries(CATS).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('');
    f.category.value = CATS[p.category] ? p.category : Object.keys(CATS)[0];
    f.title.value = p.title || '';
    f.description.value = p.description || '';
    f.link.value = p.link_url || '';
    f.student_name.value = p.student_name || '';
    f.teacher_name.value = p.teacher_name || '';
    f.course_name.value = p.course_name || '';
    f.work_date.value = p.work_date || '';
    f.materials_used.value = p.materials_used || '';
    f.academic_notes.value = p.academic_notes || '';
    const err = $('#edit-error');
    if (err) err.hidden = true;
    const fileNote = $('#edit-file-note');
    if (fileNote) {
      fileNote.textContent = p.file_name
        ? `Arquivo atual: ${p.file_name}. Para trocar o arquivo ou a capa, publique de novo e exclua este material.`
        : '';
    }
    openDialog(editModal);
  }

  async function saveEdit(e) {
    e.preventDefault();
    const err = $('#edit-error');
    const fail = (msg) => {
      if (!err) return;
      err.textContent = msg;
      err.hidden = false;
      err.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
    if (err) err.hidden = true;
    if (!isAdmin()) return fail('Apenas administradores podem editar.');
    const p = findPostById(editingId);
    if (!p) return fail('Material não encontrado. Recarregue a página.');

    const f = editForm.elements;
    const title = f.title.value.trim();
    const description = f.description.value.trim();
    const rawLink = f.link.value.trim();
    const link = rawLink ? safeUrl(rawLink) : null;
    if (title.length < 3) return fail('O título precisa ter pelo menos 3 caracteres.');
    if (description.length < 20) return fail('A descrição precisa ter pelo menos 20 caracteres.');
    if (rawLink && !link) return fail('Digite um link válido, começando com http:// ou https://.');
    if (!link && !p.file_path) return fail('O material precisa ter um arquivo ou um link.');

    const changes = {
      category: f.category.value,
      title,
      description,
      link_url: link,
      student_name: f.student_name.value.trim() || null,
      teacher_name: f.teacher_name.value.trim() || null,
      course_name: f.course_name.value.trim() || null,
      work_date: f.work_date.value.trim() || null,
      materials_used: f.materials_used.value.trim() || null,
      academic_notes: f.academic_notes.value.trim() || null,
    };

    const btn = $('button[type="submit"]', editForm);
    setBusy(btn, true, 'Salvando…');
    const { data, error } = await sb.from('posts').update(changes).eq('id', p.id).select('id');
    setBusy(btn, false);
    if (error) return fail(`Não foi possível salvar (${formatSupabaseError(error)}).`);
    if (!data || data.length === 0) return fail('Você não tem permissão para editar este item.');

    Object.assign(p, changes);
    closeDialog(editModal);
    if (view.dataset.route === 'moderacao') renderModerationGrid();
    else renderGrid();
    toast('Informações atualizadas.', 'success');
  }

  if (editModal && editForm) {
    editForm.addEventListener('submit', saveEdit);
    const cancel = $('#edit-cancel');
    if (cancel) cancel.addEventListener('click', () => closeDialog(editModal));
    const x = $('#edit-close');
    if (x) x.addEventListener('click', () => closeDialog(editModal));
    editModal.addEventListener('click', (ev) => { if (ev.target === editModal) closeDialog(editModal); });
  }

  // ---------- Roteador ----------
  const view = $('#view');

  function currentRoute() {
    const r = location.hash.replace(/^#\/?/, '').split('?')[0];
    if (r === 'inicio') return 'home';
    if ((r === 'moderacao' || r === 'integrantes') && !isAdmin()) return 'home';
    return ROUTES.includes(r) ? r : 'home';
  }

  function route() {
    if (!view) return;
    const r = currentRoute();
    const rawR = location.hash.replace(/^#\/?/, '').split('?')[0];
    if ((rawR === 'moderacao' || rawR === 'integrantes') && !isAdmin()) {
      history.replaceState(null, '', '#/home');
    }
    $$('.nav a').forEach((a) => {
      const on = a.dataset.route === r;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    syncFabState(r);
    closeMenu();
    window.scrollTo(0, 0);
    syncScrollUi();
    view.dataset.route = r;

    const pageTitle = r === 'integrantes'
      ? 'Integrantes'
      : r === 'moderacao'
        ? 'Moderação'
        : r === 'enviar'
          ? 'Enviar material'
          : r === 'sobre'
            ? 'Sobre'
            : r === 'home'
              ? 'Home'
              : PAGES[r].title;
    document.title = `${pageTitle} · ${SITE}`;

    if (r === 'integrantes') renderMembers();
    else if (r === 'moderacao') renderModeration();
    else if (r === 'enviar') renderUpload();
    else if (r === 'sobre') renderAbout();
    else renderList(r);
  }
  window.addEventListener('hashchange', route);

  // ---------- Busca global (no topo) ----------
  const globalQ = $('#global-q');
  const isListRoute = () => LIST_ROUTES.includes(currentRoute());

  if (globalQ) {
    globalQ.addEventListener('input', () => {
      state.filters.q = globalQ.value;
      if (isListRoute() && state.loaded) renderGrid();
    });

    globalQ.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (!isListRoute()) location.hash = '#/home';
      else globalQ.blur();
    });
  }

  // ---------- Atualizações automáticas ----------
  setInterval(async () => {
    if (!isAdmin() || document.hidden || !view) return;
    await loadPendingPosts();
    updateAdminNav();
    if (view.dataset.route === 'moderacao') renderModerationGrid();
  }, 60000);

  // ---------- Página: listagem ----------
  function renderList(r) {
    const page = PAGES[r];
    state.filters.cat = r === 'home' ? 'all' : r;

    view.replaceChildren($('#tpl-list').content.cloneNode(true));
    const firstName = ((state.profile && state.profile.name) || '').trim().split(/\s+/)[0];
    const eyebrowEl = $('#list-eyebrow');
    const titleEl = $('#list-title');
    const subEl = $('#list-sub');
    if (eyebrowEl) {
      eyebrowEl.textContent = r === 'home' && firstName && firstName !== 'Visitante'
        ? `Campus III · Letras · Olá, ${firstName}`
        : page.eyebrow;
    }
    if (titleEl) titleEl.textContent = page.title;
    if (subEl) subEl.textContent = page.sub;

    const sortEl = $('#sort');
    if (sortEl) {
      sortEl.value = state.filters.sort;
      sortEl.addEventListener('change', (e) => { state.filters.sort = e.target.value; renderGrid(); });
    }

    if (r === 'home') {
      const newNoticeBtn = $('#new-notice-btn');
      const cancelNoticeBtn = $('#cancel-notice-btn');
      const noticeForm = $('#notice-form');
      const moreBtn = $('#notices-more-btn');
      const noticesList = $('#notices-list');

      if (newNoticeBtn) newNoticeBtn.addEventListener('click', () => openNoticeForm());
      if (cancelNoticeBtn) cancelNoticeBtn.addEventListener('click', closeNoticeForm);
      if (noticeForm) noticeForm.addEventListener('submit', saveNotice);
      if (moreBtn) {
        moreBtn.addEventListener('click', () => {
          state.noticesExpanded = !state.noticesExpanded;
          renderBoard();
        });
      }
      if (noticesList) {
        noticesList.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-notice-action]');
          if (!btn) return;
          const id = btn.dataset.id;
          if (btn.dataset.noticeAction === 'edit') {
            const item = state.notices.find((x) => x.id === id);
            if (item) openNoticeForm(item);
          } else if (btn.dataset.noticeAction === 'delete') {
            deleteNotice(id, btn);
          }
        });
      }

      if (state.noticesLoaded) {
        renderBoard();
      } else {
        loadNotices().then(() => { if (view.dataset.route === 'home') renderBoard(); });
      }
    }

    const gridEl = $('#grid');
    if (gridEl) {
      gridEl.addEventListener('click', onGridClick);
      if (state.loaded) {
        renderGrid();
      } else {
        gridEl.innerHTML = '<div class="skeleton"></div>'.repeat(6);
        loadPosts().then(() => { if (view.dataset.route === r) renderGrid(); });
      }
    }
  }

  function filteredPosts() {
    const { q, sort, cat } = state.filters;
    const term = q.trim().toLowerCase();
    const list = state.posts.filter((p) =>
      (cat === 'all' || p.category === cat)
      && (!term || [
        p.title, p.description, p.author_name,
        p.student_name, p.teacher_name, p.course_name, p.work_date, p.materials_used, p.academic_notes,
      ].some((v) => (v || '').toLowerCase().includes(term))));
    if (sort === 'old') list.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    else if (sort === 'az') list.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'pt-BR'));
    else list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return list;
  }

  // ---------- Detalhes do material (janela) ----------
  const detailModal = $('#detail-modal');
  const FILE_IMG_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp'];

  function openDialog(d) {
    if (!d) return;
    if (typeof d.showModal === 'function') d.showModal();
    else d.setAttribute('open', '');
  }

  function closeDialog(d) {
    if (!d) return;
    if (typeof d.close === 'function') d.close();
    else d.removeAttribute('open');
  }

  function detailRowsHtml(p) {
    const size = p.file_size ? fmtSize(p.file_size) : '';
    const missing = '<em class="detail-missing">Não informado</em>';
    const rows = [
      { label: 'Descrição completa', val: p.description, wide: true },
      { label: 'Aluno(a) / Autor(a)', val: p.student_name, always: true },
      { label: 'Professor(a) / Orientador(a)', val: p.teacher_name, always: true },
      { label: 'Curso / Disciplina', val: p.course_name, always: true },
      { label: 'Criado em (data ou semestre)', val: p.work_date, always: true },
      { label: 'Publicado no site em', val: fmtDateTime(p.created_at) },
      { label: 'Enviado por', val: p.author_name },
      { label: 'Arquivo', val: p.file_name ? `${p.file_name}${size ? ` · ${size}` : ''}` : '' },
      { label: 'Material / Recursos utilizados', val: p.materials_used, wide: true },
      { label: 'Observações acadêmicas', val: p.academic_notes, wide: true },
    ];
    return rows
      .filter((r) => r.always || (r.val && String(r.val).trim() !== ''))
      .map((r) => `
        <div class="detail-row${r.wide ? ' wide' : ''}">
          <strong>${esc(r.label)}</strong>
          ${r.val && String(r.val).trim() ? `<span>${esc(r.val)}</span>` : missing}
        </div>`).join('');
  }

  async function openDetails(id) {
    const p = findPostById(id);
    if (!p || !detailModal) return;
    const cat = CATS[p.category] ? p.category : 'estagio';
    const meta = CATS[cat];
    const link = p.link_url ? safeUrl(p.link_url) : null;

    detailModal.dataset.cat = cat;
    $('#detail-cat').textContent = meta.label;
    $('#detail-title').textContent = p.title;
    $('#detail-grid').innerHTML = detailRowsHtml(p);
    $('#detail-actions').innerHTML = `
      ${link ? `<a class="btn btn-primary btn-sm" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${icon('external')}${esc(meta.action)}</a>` : ''}
      ${link ? `<button type="button" class="btn btn-sm" data-dcopy="${esc(p.id)}">${icon('copy')}Copiar link</button>` : ''}
      ${p.file_path ? `<button type="button" class="btn btn-sm${link ? '' : ' btn-primary'}" data-ddl="${esc(p.id)}">${icon('download')}Baixar</button>` : ''}`;

    const media = $('#detail-media');
    const img = $('#detail-img');
    const mediaLink = $('#detail-media-link');
    media.hidden = true;
    img.removeAttribute('src');
    openDialog(detailModal);

    let url = getCoverUrl(p.cover_path);
    if (!url && p.file_path && FILE_IMG_EXT.includes(getExt(p.file_path))) {
      const { data } = await sb.storage.from(BUCKET).createSignedUrl(p.file_path, 3600);
      url = data && data.signedUrl ? data.signedUrl : null;
    }
    if (url && detailModal.open) {
      img.src = url;
      img.alt = `Imagem de ${p.title}`;
      mediaLink.href = url;
      media.hidden = false;
    }
  }

  if (detailModal) {
    const closeBtn = $('#detail-close');
    if (closeBtn) closeBtn.addEventListener('click', () => closeDialog(detailModal));
    detailModal.addEventListener('click', (e) => { if (e.target === detailModal) closeDialog(detailModal); });
    detailModal.addEventListener('close', () => {
      const img = $('#detail-img');
      if (img) img.removeAttribute('src');
    });
    const actionsBox = $('#detail-actions');
    if (actionsBox) {
      actionsBox.addEventListener('click', (e) => {
        const dl = e.target.closest('[data-ddl]');
        if (dl) return downloadPost(dl.dataset.ddl, dl);
        const cp = e.target.closest('[data-dcopy]');
        if (cp) copyPostLink(cp.dataset.dcopy);
      });
    }
  }

  function cardHtml(p) {
    const cat = CATS[p.category] ? p.category : 'estagio';
    const meta = CATS[cat];
    const cover = getCoverUrl(p.cover_path);
    const link = p.link_url ? safeUrl(p.link_url) : null;
    const size = p.file_size ? fmtSize(p.file_size) : '';
    const isPriv = p.visibility === 'private';

    return `
      <article class="card" data-cat="${cat}">
        <div class="card-cover">
          ${cover ? `<img src="${esc(cover)}" alt="" loading="lazy">` : icon(cat)}
          <button type="button" class="cover-btn" data-action="details" data-id="${esc(p.id)}" aria-label="Ver detalhes de ${esc(p.title)}"></button>
          <span class="badge">${icon(cat)}${esc(meta.label)}</span>
          ${isPriv ? `<span class="badge badge-private" title="Acesso restrito">${icon('lock')}Privado</span>` : ''}
        </div>
        <div class="card-body">
          <h3>${esc(p.title)}</h3>
          ${p.description ? `<p class="desc">${esc(p.description)}</p>` : ''}
          <div class="meta">
            <span>por ${esc(p.student_name || p.author_name || 'Aluno')}</span>
            <span>${esc(fmtDate(p.created_at))}</span>
            ${size ? `<span>${esc(size)}</span>` : ''}
          </div>
        </div>
        <div class="card-actions">
          ${link ? `<a class="btn btn-primary btn-sm btn-main" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${icon('external')}${esc(meta.action)}</a>` : ''}
          ${link ? `<button type="button" class="btn btn-sm btn-icon-only" data-action="copy-link" data-id="${esc(p.id)}" aria-label="Copiar link de ${esc(p.title)}" title="Copiar link">${icon('copy')}</button>` : ''}
          ${p.file_path ? `<button type="button" class="btn btn-sm btn-main${link ? '' : ' btn-primary'}" data-action="download" data-id="${esc(p.id)}">${icon('download')}Baixar</button>` : ''}
          <button type="button" class="btn btn-sm btn-details" data-action="details" data-id="${esc(p.id)}">${icon('info')}Detalhes</button>
          ${canDelete() ? `<button type="button" class="btn btn-sm btn-icon-only" data-action="edit" data-id="${esc(p.id)}" aria-label="Editar ${esc(p.title)}" title="Editar informações">${icon('edit')}</button>` : ''}
          ${canDelete() ? `<button type="button" class="btn btn-sm btn-danger btn-icon-only" data-action="delete" data-id="${esc(p.id)}" aria-label="Excluir ${esc(p.title)}" title="Excluir material">${icon('x')}</button>` : ''}
        </div>
      </article>`;
  }

  function renderGrid() {
    const grid = $('#grid');
    if (!grid) return;
    const list = filteredPosts();
    const count = $('#count');
    if (count) {
      count.hidden = list.length === 0;
      count.textContent = list.length === 1 ? '1 material' : `${list.length} materiais`;
    }

    if (list.length === 0) {
      let title = 'Nada encontrado';
      let text = 'Tente buscar com outras palavras.';
      if (state.posts.length === 0) {
        title = 'Ainda não há materiais aqui';
        text = 'Seja o primeiro a compartilhar! Use o botão flutuante Enviar.';
      } else if (!state.filters.q.trim()) {
        title = 'Nada por aqui ainda';
        text = 'Ainda não há materiais nesta categoria. Use o botão flutuante Enviar para publicar o primeiro.';
      }
      grid.innerHTML = `
        <div class="empty">
          <h3>${esc(title)}</h3>
          <p>${esc(text)}</p>
        </div>`;
      return;
    }
    grid.innerHTML = list.map(cardHtml).join('');
  }

  function onGridClick(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    if (btn.dataset.action === 'details') return openDetails(btn.dataset.id);
    if (btn.dataset.action === 'download') downloadPost(btn.dataset.id, btn);
    if (btn.dataset.action === 'copy-link') copyPostLink(btn.dataset.id);
    if (btn.dataset.action === 'edit') return openEdit(btn.dataset.id);
    if (btn.dataset.action === 'delete') deletePost(btn.dataset.id, btn, false);
  }

  // ---------- Página: moderação (apenas admins) ----------
  function moderationCardHtml(p) {
    const cat = CATS[p.category] ? p.category : 'estagio';
    const meta = CATS[cat];
    const cover = getCoverUrl(p.cover_path);
    const link = p.link_url ? safeUrl(p.link_url) : null;
    const size = p.file_size ? fmtSize(p.file_size) : '';
    const isPriv = p.visibility === 'private';

    return `
      <article class="card" data-cat="${cat}">
        <div class="card-cover">
          ${cover ? `<img src="${esc(cover)}" alt="" loading="lazy">` : icon(cat)}
          <button type="button" class="cover-btn" data-action="details" data-id="${esc(p.id)}" aria-label="Ver detalhes de ${esc(p.title)}"></button>
          <span class="badge">${icon(cat)}${esc(meta.label)}</span>
          ${isPriv ? `<span class="badge badge-private" title="Acesso restrito">${icon('lock')}Privado</span>` : ''}
        </div>
        <div class="card-body">
          <h3>${esc(p.title)}</h3>
          ${p.description ? `<p class="desc">${esc(p.description)}</p>` : ''}
          <div class="meta">
            <span>por ${esc(p.student_name || p.author_name || 'Aluno')}</span>
            <span>${esc(fmtDate(p.created_at))}</span>
            ${size ? `<span>${esc(size)}</span>` : ''}
          </div>
        </div>
        <div class="card-actions">
          ${link ? `<a class="btn btn-sm btn-main" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${icon('external')}${esc(meta.action)}</a>` : ''}
          ${p.file_path ? `<button type="button" class="btn btn-sm btn-main" data-action="download" data-id="${esc(p.id)}">${icon('download')}Baixar</button>` : ''}
          <button type="button" class="btn btn-sm btn-details" data-action="details" data-id="${esc(p.id)}">${icon('info')}Detalhes</button>
          <button type="button" class="btn btn-sm btn-icon-only" data-action="edit" data-id="${esc(p.id)}" aria-label="Editar ${esc(p.title)}" title="Editar antes de aprovar">${icon('edit')}</button>
          <button type="button" class="btn btn-primary btn-sm btn-main" data-action="approve" data-id="${esc(p.id)}">${icon('check')}Aprovar</button>
          <button type="button" class="btn btn-sm btn-danger btn-icon-only" data-action="reject" data-id="${esc(p.id)}" aria-label="Recusar ${esc(p.title)}" title="Recusar envio">${icon('x')}</button>
        </div>
      </article>`;
  }

  function renderModerationGrid() {
    const grid = $('#mod-grid');
    if (!grid) return;
    const list = state.pendingPosts;
    const count = $('#mod-count');
    if (count) {
      count.hidden = list.length === 0;
      count.textContent = list.length === 1 ? '1 envio pendente' : `${list.length} envios pendentes`;
    }

    if (list.length === 0) {
      grid.innerHTML = `
        <div class="empty">
          <h3>Nenhum envio pendente</h3>
          <p>Todos os envios já foram revisados.</p>
        </div>`;
      return;
    }
    grid.innerHTML = list.map(moderationCardHtml).join('');
  }

  function onModerationClick(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    if (btn.dataset.action === 'details') return openDetails(btn.dataset.id);
    const id = btn.dataset.id;
    if (btn.dataset.action === 'edit') return openEdit(id);
    if (btn.dataset.action === 'download') downloadPost(id, btn);
    if (btn.dataset.action === 'approve') approvePost(id, btn);
    if (btn.dataset.action === 'reject') deletePost(id, btn, true);
  }

  function renderModeration() {
    if (!isAdmin()) {
      location.hash = '#/home';
      return;
    }
    view.replaceChildren($('#tpl-moderation').content.cloneNode(true));
    const modGrid = $('#mod-grid');
    if (modGrid) modGrid.addEventListener('click', onModerationClick);

    if (state.pendingLoaded) {
      renderModerationGrid();
    } else if (modGrid) {
      modGrid.innerHTML = '<div class="skeleton"></div>'.repeat(3);
      loadPendingPosts().then(() => { if (view.dataset.route === 'moderacao') renderModerationGrid(); });
    }
  }

  // ---------- Página: enviar ----------
  function renderUpload() {
    view.replaceChildren($('#tpl-upload').content.cloneNode(true));

    const form = $('#form-upload');
    const select = $('#up-category');
    if (!form || !select) return;

    select.innerHTML = Object.entries(CATS).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('');

    const uploadLead = $('#upload-lead');
    const uploadSubmitBtn = $('#upload-submit-btn');
    if (isAdmin()) {
      if (uploadLead) uploadLead.textContent = 'Publique um arquivo, um link, ou ambos diretamente no Blog letras campus III.';
      if (uploadSubmitBtn) uploadSubmitBtn.textContent = 'Publicar agora';
    } else {
      if (uploadLead) uploadLead.textContent = 'Envie um arquivo, um link, ou ambos. Após aprovação da administração, o material ficará visível no site.';
      if (uploadSubmitBtn) uploadSubmitBtn.textContent = 'Enviar para aprovação';
    }

    const idBox = $('#visitor-identity-box');
    const savedHint = $('#visitor-identity-saved-hint');
    const idFieldsWrap = $('#visitor-identity-fields');
    if (state.user && idBox) {
      idBox.hidden = true;
    } else if (idBox) {
      const saved = getSavedVisitorIdentity();
      if (saved && saved.email) {
        if (form.elements.visitor_email) form.elements.visitor_email.value = saved.email || '';
        if (form.elements.visitor_name) form.elements.visitor_name.value = saved.full_name || '';
        if (form.elements.visitor_whatsapp) form.elements.visitor_whatsapp.value = saved.whatsapp || '';
        if (form.elements.visitor_course) form.elements.visitor_course.value = saved.course || '';
        if (form.elements.visitor_classroom) form.elements.visitor_classroom.value = saved.classroom || '';
        if (savedHint) {
          savedHint.hidden = false;
          savedHint.innerHTML = `Identificação já registrada para <strong>${esc(saved.email)}</strong>. <button type="button" class="btn btn-sm" id="edit-visitor-id-btn" style="margin-left:.4rem;">Editar dados</button>`;
        }
        if (idFieldsWrap) idFieldsWrap.hidden = true;
        const editBtn = $('#edit-visitor-id-btn');
        if (editBtn && idFieldsWrap) {
          editBtn.addEventListener('click', () => {
            idFieldsWrap.hidden = false;
            editBtn.hidden = true;
          });
        }
      }
    }

    const hints = {
      eventos: 'Compartilhe programações, cartazes, links de inscrição ou registros de eventos.',
      publicacoes: 'Envie o PDF da publicação ou cole o link da revista, do livro ou dos anais.',
      jogos: 'Para jogos online, cole aqui o link para jogar. Se preferir, envie o .zip do jogo no campo Arquivo.',
      estagio: 'Compartilhe fichas, modelos de relatório, planos de aula ou links de estágio.',
      enade: 'Compartilhe provas comentadas, simulados, resumos ou links de preparação para o Enade.',
      extensao: 'Compartilhe projetos, editais, oficinas, registros ou links de extensão.',
      pesquisa: 'Compartilhe artigos, resumos, referências ou links de pesquisa acadêmica.',
      tcc: 'Envie PDF/DOCX/ZIP do TCC ou cole o link do Google Docs, Overleaf, GitHub ou apresentação.',
    };
    const updateHint = () => {
      const hintEl = $('#link-hint');
      if (hintEl) hintEl.textContent = hints[select.value] || '';
    };
    select.addEventListener('change', updateHint);
    updateHint();

    const desc = form.elements.description;
    if (desc) {
      desc.addEventListener('input', () => {
        const dc = $('#desc-count');
        if (dc) dc.textContent = `${desc.value.length}/1000`;
      });
    }

    const fileInput = $('#up-file');
    const filePreview = $('#file-preview');
    const filePreviewText = $('#file-preview-text');
    const clearFile = () => {
      if (fileInput) fileInput.value = '';
      if (filePreview) filePreview.hidden = true;
      if (filePreviewText) filePreviewText.textContent = '';
    };
    if (fileInput) {
      fileInput.addEventListener('change', () => {
        const f = fileInput.files && fileInput.files[0];
        if (!f) return clearFile();
        if (filePreviewText) filePreviewText.textContent = `${f.name} · ${fmtSize(f.size)}`;
        if (filePreview) filePreview.hidden = false;
      });
    }
    const clearFileBtn = $('#clear-file-btn');
    if (clearFileBtn) clearFileBtn.addEventListener('click', clearFile);

    const coverInput = $('#up-cover');
    const coverWrap = $('#cover-preview-wrap');
    const coverImg = $('#cover-preview-img');
    let coverObjectUrl = null;
    const clearCover = () => {
      if (coverObjectUrl) {
        URL.revokeObjectURL(coverObjectUrl);
        coverObjectUrl = null;
      }
      if (coverInput) coverInput.value = '';
      if (coverImg) coverImg.src = '';
      if (coverWrap) coverWrap.hidden = true;
    };
    if (coverInput) {
      coverInput.addEventListener('change', () => {
        const f = coverInput.files && coverInput.files[0];
        if (!f) return clearCover();
        if (coverObjectUrl) URL.revokeObjectURL(coverObjectUrl);
        coverObjectUrl = URL.createObjectURL(f);
        if (coverImg) coverImg.src = coverObjectUrl;
        if (coverWrap) coverWrap.hidden = false;
      });
    }
    const clearCoverBtn = $('#clear-cover-btn');
    if (clearCoverBtn) clearCoverBtn.addEventListener('click', clearCover);

    form.addEventListener('submit', submitUpload);
  }

  async function submitUpload(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const errBox = $('#upload-error');
    const fail = (msg) => {
      if (!errBox) return;
      errBox.textContent = msg;
      errBox.hidden = false;
      errBox.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
    if (errBox) errBox.hidden = true;

    const category = form.elements.category.value;
    const title = form.elements.title.value.trim();
    const description = form.elements.description.value.trim();
    const rawLink = form.elements.link.value.trim();
    const file = (form.elements.file.files && form.elements.file.files[0]) || null;
    const cover = (form.elements.cover.files && form.elements.cover.files[0]) || null;

    const studentName = form.elements.student_name ? form.elements.student_name.value.trim() : '';
    const teacherName = form.elements.teacher_name ? form.elements.teacher_name.value.trim() : '';
    const courseName = form.elements.course_name ? form.elements.course_name.value.trim() : '';
    const workDate = form.elements.work_date ? form.elements.work_date.value.trim() : '';
    const materialsUsed = form.elements.materials_used ? form.elements.materials_used.value.trim() : '';
    const academicNotes = form.elements.academic_notes ? form.elements.academic_notes.value.trim() : '';

    const visitorEmail = form.elements.visitor_email ? form.elements.visitor_email.value.trim().toLowerCase() : '';
    const visitorName = form.elements.visitor_name ? form.elements.visitor_name.value.trim() : '';
    const visitorWhatsapp = form.elements.visitor_whatsapp ? form.elements.visitor_whatsapp.value.trim() : '';
    const visitorCourse = form.elements.visitor_course ? form.elements.visitor_course.value.trim() : '';
    const visitorClassroom = form.elements.visitor_classroom ? form.elements.visitor_classroom.value.trim() : '';

    if (title.length < 3) return fail('O título precisa ter pelo menos 3 caracteres.');
    if (description.length < 20) return fail('Escreva uma descrição mais completa (mínimo de 20 caracteres): ela aparece no botão Detalhes do material.');
    const link = rawLink ? safeUrl(rawLink) : null;
    if (rawLink && !link) return fail('Digite um link válido, começando com http:// ou https://.');
    if (!link && !file) return fail('Envie um arquivo ou informe um link.');

    if (file) {
      if (!FILE_EXT.includes(getExt(file.name))) return fail('Tipo de arquivo não permitido. Veja a lista de tipos aceitos.');
      if (file.size > MAX_FILE) return fail('O arquivo ultrapassa os 25 MB. Para arquivos grandes, publique um link.');
    }
    if (cover) {
      if (!COVER_EXT.includes(getExt(cover.name))) return fail('A capa precisa ser PNG, JPG, WEBP ou GIF.');
      if (cover.size > MAX_COVER) return fail('A imagem de capa ultrapassa os 5 MB.');
    }

    const btn = $('button[type="submit"]', form);
    setBusy(btn, true, 'Enviando…');

    const folderPrefix = state.user ? `${state.user.id}/` : 'public/';
    const uploaded = [];
    const upload = async (f, prefix) => {
      const path = `${folderPrefix}${prefix}${Date.now()}-${safeFileName(f.name)}`;
      const { error } = await sb.storage.from(BUCKET).upload(path, f, { cacheControl: '3600', upsert: false });
      if (error) throw new Error(`Storage: ${formatSupabaseError(error)}`);
      uploaded.push(path);
      return path;
    };

    try {
      const filePath = file ? await upload(file, '') : null;
      const coverPath = cover ? await upload(cover, 'capa-') : null;

      const resolvedAuthor = state.user
        ? (state.profile?.name || 'Colaborador')
        : (visitorName || studentName || 'Visitante');

      const payload = {
        user_id: state.user ? state.user.id : null,
        author_name: resolvedAuthor,
        title,
        description,
        category,
        visibility: 'public',
        link_url: link,
        file_path: filePath,
        file_name: file ? file.name : null,
        file_size: file ? file.size : null,
        cover_path: coverPath,
        student_name: studentName || null,
        teacher_name: teacherName || null,
        course_name: courseName || null,
        work_date: workDate || null,
        materials_used: materialsUsed || null,
        academic_notes: academicNotes || null,
      };
      if (!isAdmin()) payload.status = 'pending';

      // Sem .select(): visitantes não têm permissão de leitura sobre posts pendentes.
      const { error } = await sb.from('posts').insert(payload);
      if (error) {
        throw new Error(`Banco de dados: ${formatSupabaseError(error)}`);
      }

      if (!state.user && visitorEmail && visitorEmail.includes('@')) {
        await sb.rpc('upsert_visitor_identity', {
          p_email: visitorEmail,
          p_full_name: visitorName || studentName || null,
          p_whatsapp: visitorWhatsapp || null,
          p_course: visitorCourse || courseName || null,
          p_classroom: visitorClassroom || null,
        });
        saveVisitorIdentityLocally({
          email: visitorEmail,
          full_name: visitorName || studentName || '',
          whatsapp: visitorWhatsapp,
          course: visitorCourse || courseName || '',
          classroom: visitorClassroom,
        });
      }

    } catch (err) {
      console.error(err);
      if (uploaded.length) await sb.storage.from(BUCKET).remove(uploaded);
      setBusy(btn, false);
      return fail(`Não foi possível publicar (${formatSupabaseError(err)}).`);
    }

    setBusy(btn, false);

    if (isAdmin()) {
      state.loaded = false;
      toast('Material publicado!', 'success');
      const targetHash = `#/${category}`;
      if (location.hash === targetHash) route();
      else location.hash = targetHash;
    } else {
      toast('Enviado para análise! Um administrador irá revisar antes de publicar.', 'success');
      if (location.hash === '#/home') route();
      else location.hash = '#/home';
    }
  }

  // ---------- Página: sobre ----------
  function renderAbout() {
    if (!view) return;
    view.replaceChildren($('#tpl-about').content.cloneNode(true));
    $$('[data-site-name]', view).forEach((n) => { n.textContent = SITE; });
  }
})();
