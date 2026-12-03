/* =====================================================================
   BLOG LETRAS CAMPUS III — Aplicação modular (Supabase + Mural + Catalogação)
   ===================================================================== */

(function () {
  'use strict';

  var SUPABASE_URL = 'https://qzuciaabqfvopuejghri.supabase.co';
  var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF6dWNpYWFicWZ2b3B1ZWpnaHJpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY1MTk0ODksImV4cCI6MjA5MjA5NTQ4OX0.8qRrbY7H38cE8wL3H7YByL8h27g658N73c8r41gR0v8';

  var BUCKET = 'materials';
  var MAX_FILE_BYTES = 50 * 1024 * 1024;
  var MAX_COVER_BYTES = 5 * 1024 * 1024;
  var NOTICES_INITIAL_LIMIT = 2;

  var CATEGORIES = [
    { slug: 'pesquisa',    label: 'Pesquisa',    desc: 'Grupos de estudo, iniciação científica, artigos e projetos investigativos.' },
    { slug: 'extensao',    label: 'Extensão',    desc: 'Ações comunitárias, oficinas, cursos abertos e projetos de extensão.' },
    { slug: 'estagio',     label: 'Estágio',     desc: 'Orientações, fichas, planos de aula, cartas e materiais de estágio supervisionado.' },
    { slug: 'tcc',         label: 'TCC',         desc: 'Normas, modelos, cronogramas, bancas e referências para trabalho de conclusão.' },
    { slug: 'enade',       label: 'Enade',       desc: 'Provas anteriores, questões comentadas, simulados e guias de preparação.' },
    { slug: 'eventos',     label: 'Eventos',     desc: 'Semanas acadêmicas, palestras, mesas-redondas, colóquios e chamadas.' },
    { slug: 'publicacoes', label: 'Publicações', desc: 'Revistas, coletâneas, e-books, ensaios e produções discentes e docentes.' },
    { slug: 'jogos',       label: 'Jogos',       desc: 'Jogos pedagógicos, quizzes literários, dinâmicas e recursos lúdicos de Letras.' }
  ];

  var CAT_MAP = {};
  CATEGORIES.forEach(function (c) { CAT_MAP[c.slug] = c; });

  var ROUTES = ['home', 'pesquisa', 'extensao', 'estagio', 'tcc', 'enade', 'eventos', 'publicacoes', 'jogos', 'sobre', 'enviar', 'integrantes', 'moderacao'];
  var CATEGORY_SLUGS = CATEGORIES.map(function (c) { return c.slug; });

  var ICONS = {
    pesquisa:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/><path d="M11 8v6"/><path d="M8 11h6"/></svg>',
    extensao:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    estagio:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><line x1="12" y1="12" x2="12" y2="16"/><line x1="10" y1="14" x2="14" y2="14"/></svg>',
    tcc:         '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>',
    enade:       '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
    eventos:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    publicacoes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><line x1="8" y1="7" x2="16" y2="7"/><line x1="8" y1="11" x2="14" y2="11"/></svg>',
    jogos:       '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="6" y1="12" x2="10" y2="12"/><line x1="8" y1="10" x2="8" y2="14"/><circle cx="15" cy="11" r="1"/><circle cx="18" cy="13" r="1"/><rect x="2" y="6" width="20" height="12" rx="4"/></svg>',
    megafone:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 11l18-5v12L3 13v-2z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>',
    pin:         '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>',
    clock:       '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    folder:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
    mail:        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
    phone:       '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
    eye:         '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>'
  };

  var sb = null;
  var state = {
    session: null,
    profile: null,
    materials: [],
    notices: [],
    profilesList: [],
    visitorsList: [],
    pendingCount: 0,
    globalQuery: '',
    homeCategory: 'all',
    showAllNotices: false,
    editingNoticeId: null,
    noticeFormOpen: false,
    expandedDetails: {},
    visitor: null,
    pendingVisitorAction: null
  };

  var toastTimer = null;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function escapeAttr(s) {
    return String(s || '').replace(/"/g, '&quot;');
  }

  function sanitizeUrl(url) {
    if (!url) return null;
    var trimmed = String(url).trim();
    if (/^(https?:\/\/|\/|\.\/|\.\.\/)/i.test(trimmed)) return trimmed;
    return null;
  }

  function isImageUrl(url) {
    var safe = sanitizeUrl(url);
    if (!safe) return false;
    return /\.(png|jpe?g|gif|webp|avif|svg)(\?|#|$)/i.test(safe);
  }

  function getInitials(name, email) {
    var base = (name || email || 'U').trim();
    var parts = base.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return base.slice(0, 2).toUpperCase();
  }

  function formatWhatsappHref(raw) {
    var digits = String(raw || '').replace(/\D+/g, '');
    if (!digits) return null;
    if (digits.length <= 11 && !digits.startsWith('55')) digits = '55' + digits;
    return 'https://wa.me/' + digits;
  }

  function formatDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function formatDateTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
      ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function formatBytes(bytes) {
    if (!bytes) return '';
    var k = 1024, sizes = ['B', 'KB', 'MB', 'GB'];
    var i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  function toast(msg, type) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast show' + (type ? ' ' + type : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = 'toast'; }, 3400);
  }

  function applyTheme(theme) {
    var t = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('blog_theme', t); } catch (e) {}
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#07080c' : '#f3f5f9');
  }

  function loadStoredVisitor() {
    try {
      var raw = localStorage.getItem('blog_visitor_identity');
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && parsed.name) return parsed;
    } catch (e) {}
    return null;
  }

  function saveStoredVisitor(v) {
    state.visitor = v;
    try { localStorage.setItem('blog_visitor_identity', JSON.stringify(v)); } catch (e) {}
  }

  async function recordVisitorIdentity(visitor) {
    var payload = {
      name: visitor.name.trim(),
      email: visitor.email ? visitor.email.trim().toLowerCase() : null,
      whatsapp: visitor.whatsapp ? visitor.whatsapp.trim() : null,
      last_seen_at: new Date().toISOString()
    };
    try {
      await sb.from('visitor_identities').insert(payload);
    } catch (e) {
      console.warn('Registro de visitante não persistido:', e);
    }
  }

  function openVisitorModal(onReady) {
    state.pendingVisitorAction = onReady;
    var modal = $('#visitor-modal');
    if (!modal || typeof modal.showModal !== 'function') {
      if (typeof onReady === 'function') onReady(state.visitor || { name: 'Visitante' });
      return;
    }
    var cur = state.visitor || {};
    $('#v-name').value = cur.name || '';
    $('#v-email').value = cur.email || '';
    $('#v-whatsapp').value = cur.whatsapp || '';
    var err = $('#visitor-error');
    err.hidden = true;
    err.textContent = '';
    modal.showModal();
    setTimeout(function () { $('#v-name').focus(); }, 40);
  }

  function closeVisitorModal() {
    var modal = $('#visitor-modal');
    if (modal && modal.open) modal.close();
    state.pendingVisitorAction = null;
  }

  /* ---------- Visualizador de imagem no próprio site (Lightbox) ---------- */
  function openImageViewer(material) {
    var modal = $('#image-viewer-modal');
    if (!modal || typeof modal.showModal !== 'function') return;

    var imgUrl = getMaterialImageUrl(material);
    if (!imgUrl) return;

    var cat = CAT_MAP[material.category];
    var origUrl = sanitizeUrl(material.file_url) || sanitizeUrl(material.external_url) || imgUrl;

    $('#viewer-badge').textContent = cat ? cat.label : (material.category || 'Material');
    $('#viewer-title').textContent = material.title || 'Material sem título';

    var dlBtn = $('#viewer-download-btn');
    dlBtn.href = origUrl;

    var viewerImg = $('#viewer-img');
    viewerImg.src = imgUrl;
    viewerImg.alt = material.title || 'Imagem do material';

    var infoHtml = '';
    if (material.description) {
      infoHtml += '<div class="viewer-info-block"><strong>Resumo</strong><p>' + escapeHtml(material.description) + '</p></div>';
    }
    if (material.student_notes) {
      infoHtml += '<div class="viewer-info-block"><strong>O que o aluno precisa saber</strong><p>' + escapeHtml(material.student_notes) + '</p></div>';
    }
    if (material.subject) {
      infoHtml += '<div class="viewer-info-block"><strong>Disciplina / Componente</strong><span>' + escapeHtml(material.subject) + '</span></div>';
    }
    if (material.semester) {
      infoHtml += '<div class="viewer-info-block"><strong>Período / Semestre</strong><span>' + escapeHtml(material.semester) + '</span></div>';
    }
    if (material.professor) {
      infoHtml += '<div class="viewer-info-block"><strong>Docente / Responsável</strong><span>' + escapeHtml(material.professor) + '</span></div>';
    }
    if (material.course_level) {
      infoHtml += '<div class="viewer-info-block"><strong>Nível / Modalidade</strong><span>' + escapeHtml(material.course_level) + '</span></div>';
    }
    if (material.resource_type) {
      infoHtml += '<div class="viewer-info-block"><strong>Tipo de recurso</strong><span>' + escapeHtml(material.resource_type) + '</span></div>';
    }
    if (material.authors) {
      infoHtml += '<div class="viewer-info-block"><strong>Autoria</strong><span>' + escapeHtml(material.authors) + '</span></div>';
    }
    if (material.publication_year) {
      infoHtml += '<div class="viewer-info-block"><strong>Ano</strong><span>' + escapeHtml(String(material.publication_year)) + '</span></div>';
    }
    if (material.keywords) {
      infoHtml += '<div class="viewer-info-block"><strong>Palavras-chave</strong><span>' + escapeHtml(material.keywords) + '</span></div>';
    }
    if (material.reference_note) {
      infoHtml += '<div class="viewer-info-block"><strong>Referência / Observação</strong><p>' + escapeHtml(material.reference_note) + '</p></div>';
    }
    infoHtml += '<div class="viewer-info-block"><strong>Enviado por</strong><span>' + escapeHtml(material.author_name || 'Colaborador') + (material.created_at ? ' · ' + formatDate(material.created_at) : '') + '</span></div>';

    $('#viewer-info').innerHTML = infoHtml;
    modal.showModal();
  }

  function closeImageViewer() {
    var modal = $('#image-viewer-modal');
    if (modal && modal.open) modal.close();
    var viewerImg = $('#viewer-img');
    if (viewerImg) viewerImg.src = '';
  }

  function getMaterialImageUrl(m) {
    var cover = sanitizeUrl(m.cover_url);
    if (cover) return cover;
    if (isImageUrl(m.file_url)) return sanitizeUrl(m.file_url);
    if (isImageUrl(m.external_url)) return sanitizeUrl(m.external_url);
    return null;
  }

  /* ---------- Permissões ---------- */
  function isAuthenticated() {
    return !!(state.session && state.session.user);
  }

  function isApproved() {
    return !!(isAuthenticated() && state.profile && state.profile.approved);
  }

  function isAdmin() {
    return !!(isApproved() && state.profile.role === 'admin');
  }

  function canModifyMaterial(m) {
    if (!isApproved() || !m) return false;
    if (isAdmin()) return true;
    return !!(state.session && state.session.user && m.created_by === state.session.user.id);
  }

  function getRoute() {
    var hash = window.location.hash || '#/home';
    var clean = hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
    if (!clean) return 'home';
    return ROUTES.indexOf(clean) !== -1 ? clean : 'home';
  }

  function setRoute(route) {
    var target = '#/' + route;
    if (window.location.hash !== target) {
      window.location.hash = target;
    } else {
      renderRoute();
    }
  }

  function setNav(open) {
    var nav = $('#main-nav');
    var btn = $('#menu-toggle');
    if (!nav || !btn) return;
    nav.classList.toggle('open', !!open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function updateChrome() {
    var authed = isAuthenticated();
    var approved = isApproved();
    var admin = isAdmin();
    var route = getRoute();

    var chip = $('#user-chip');
    var nameEl = $('#user-name');
    var adminBadge = $('#admin-badge');
    var authBtn = $('#auth-btn');
    var logoutBtn = $('#logout-btn');
    var navInt = $('#nav-integrantes');
    var navMod = $('#nav-moderacao');
    var badge = $('#pending-badge');

    if (authed && state.profile) {
      chip.hidden = false;
      nameEl.textContent = state.profile.full_name || state.profile.email || 'Conta';
      adminBadge.hidden = !admin;
      authBtn.hidden = true;
      logoutBtn.hidden = false;
    } else if (state.visitor && state.visitor.name) {
      chip.hidden = false;
      nameEl.textContent = state.visitor.name;
      adminBadge.hidden = true;
      authBtn.hidden = false;
      logoutBtn.hidden = true;
    } else {
      chip.hidden = true;
      adminBadge.hidden = true;
      authBtn.hidden = false;
      logoutBtn.hidden = true;
    }

    navInt.hidden = !admin;
    navMod.hidden = !admin;

    if (admin && state.pendingCount > 0) {
      badge.textContent = String(state.pendingCount);
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }

    $$('#main-nav a').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-route') === route);
    });

    var fabEnviar = $('#fab-enviar');
    if (fabEnviar) {
      fabEnviar.classList.toggle('is-current', route === 'enviar');
    }

    updateScrollProgress();

    if (authed && !approved && route !== 'home' && route !== 'sobre') {
      toast('Sua conta aguarda aprovação de um administrador.', 'error');
      setRoute('home');
    } else if ((route === 'integrantes' || route === 'moderacao') && !admin) {
      toast('Acesso restrito a administradores.', 'error');
      setRoute('home');
    }
  }

  function updateScrollProgress() {
    var bar = $('#scroll-progress');
    var fabTop = $('#fab-top');
    var doc = document.documentElement;
    var scrollTop = window.scrollY || doc.scrollTop || 0;
    var maxScroll = Math.max(0, doc.scrollHeight - window.innerHeight);
    var pct = maxScroll > 0 ? Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100)) : 0;
    if (bar) bar.style.width = pct.toFixed(1) + '%';
    if (fabTop) fabTop.classList.toggle('visible', scrollTop > 320);
  }

  /* ---------- Dados Supabase ---------- */
  async function loadProfile(user) {
    if (!user) { state.profile = null; return; }
    var res = await sb.from('profiles').select('*').eq('id', user.id).single();
    if (res.data) {
      state.profile = res.data;
      return;
    }
    var fallback = {
      id: user.id,
      email: user.email,
      full_name: (user.user_metadata && user.user_metadata.full_name) || user.email.split('@')[0],
      role: 'user',
      approved: false
    };
    var ins = await sb.from('profiles').insert(fallback).select().single();
    state.profile = ins.data || fallback;
  }

  async function loadMaterials() {
    var query = sb.from('materials').select('*').eq('status', 'approved').order('created_at', { ascending: false });
    if (!isAdmin()) {
      if (isApproved() && state.session && state.session.user) {
        query = query.or('visibility.eq.public,allowed_users.cs.{"' + state.session.user.id + '"}');
      } else {
        query = query.eq('visibility', 'public');
      }
    }
    var res = await query;
    if (res.error) {
      console.error('Erro ao carregar materiais:', res.error);
      state.materials = [];
      return;
    }
    state.materials = res.data || [];
  }

  async function loadNotices() {
    var res = await sb.from('notices').select('*').order('pinned', { ascending: false }).order('created_at', { ascending: false });
    if (res.error) {
      console.warn('Erro ao carregar avisos:', res.error);
      state.notices = [];
      return;
    }
    state.notices = res.data || [];
  }

  async function loadPendingCount() {
    if (!isAdmin()) { state.pendingCount = 0; return; }
    var pRes = await sb.from('profiles').select('id', { count: 'exact', head: true }).eq('approved', false);
    var mRes = await sb.from('materials').select('id', { count: 'exact', head: true }).eq('status', 'pending');
    state.pendingCount = (pRes.count || 0) + (mRes.count || 0);
  }

  async function loadAllUsers() {
    if (!isAdmin()) return;
    var pRes = await sb.from('profiles').select('*').order('created_at', { ascending: false });
    state.profilesList = pRes.data || [];

    var vRes = await sb.from('visitor_identities').select('*').order('last_seen_at', { ascending: false });
    state.visitorsList = vRes.error ? [] : (vRes.data || []);
  }

  async function refreshAll() {
    await loadMaterials();
    await loadNotices();
    await loadPendingCount();
    updateChrome();
  }

  /* ---------- Mural de Avisos ---------- */
  function canManageNotices() {
    return isAdmin();
  }

  function renderNoticeFormHtml(editingNotice) {
    var isEdit = !!editingNotice;
    return (
      '<form id="notice-form" class="notice-form" novalidate>' +
        '<h4>' + (isEdit ? 'Editar aviso' : 'Novo aviso no mural') + '</h4>' +
        '<div class="field">' +
          '<label for="notice-title">Título do aviso *</label>' +
          '<input id="notice-title" type="text" required maxlength="140" value="' + escapeAttr(isEdit ? editingNotice.title : '') + '" placeholder="Ex.: Inscrições abertas para monitoria de Literatura" />' +
        '</div>' +
        '<div class="field">' +
          '<label for="notice-body">Mensagem *</label>' +
          '<textarea id="notice-body" required maxlength="2000" placeholder="Escreva o comunicado para o Campus III...">' + escapeHtml(isEdit ? editingNotice.body : '') + '</textarea>' +
        '</div>' +
        '<label class="check" style="margin-bottom: .9rem;">' +
          '<input id="notice-pinned" type="checkbox"' + (isEdit && editingNotice.pinned ? ' checked' : '') + ' />' +
          '<span>Fixar aviso no topo do mural</span>' +
        '</label>' +
        '<p id="notice-error" class="form-error" role="alert" hidden></p>' +
        '<div class="form-actions">' +
          '<button type="submit" class="btn btn-primary btn-sm" id="notice-submit">' + (isEdit ? 'Salvar alterações' : 'Publicar aviso') + '</button>' +
          '<button type="button" class="btn btn-sm" id="notice-cancel">Cancelar</button>' +
        '</div>' +
      '</form>'
    );
  }

  function renderNoticeItemHtml(n) {
    var canMod = canManageNotices();
    var updated = n.updated_at && n.created_at && (new Date(n.updated_at).getTime() - new Date(n.created_at).getTime() > 2000);
    return (
      '<article class="notice-item' + (n.pinned ? ' pinned' : '') + '" data-notice-id="' + escapeAttr(n.id) + '">' +
        '<div class="notice-top">' +
          '<div class="notice-title-row">' +
            (n.pinned ? '<span class="pin-tag">' + ICONS.pin + ' Fixado</span>' : '') +
            '<h4>' + escapeHtml(n.title) + '</h4>' +
          '</div>' +
          (canMod ? (
            '<div class="notice-actions">' +
              '<button type="button" class="btn btn-sm btn-notice-pin" data-id="' + escapeAttr(n.id) + '">' + (n.pinned ? 'Desafixar' : 'Fixar') + '</button>' +
              '<button type="button" class="btn btn-sm btn-notice-edit" data-id="' + escapeAttr(n.id) + '">Editar</button>' +
              '<button type="button" class="btn btn-sm btn-danger btn-notice-del" data-id="' + escapeAttr(n.id) + '">Excluir</button>' +
            '</div>'
          ) : '') +
        '</div>' +
        '<p class="notice-body">' + escapeHtml(n.body) + '</p>' +
        '<div class="notice-foot">' +
          '<div class="notice-meta">' +
            '<span>Por <strong>' + escapeHtml(n.author_name || 'Administração') + '</strong></span>' +
            '<span>Publicado em ' + escapeHtml(formatDateTime(n.created_at)) + '</span>' +
          '</div>' +
          (updated ? '<span class="notice-updated">' + ICONS.clock + ' Atualizado em ' + escapeHtml(formatDateTime(n.updated_at)) + '</span>' : '') +
        '</div>' +
      '</article>'
    );
  }

  function renderNoticesBoardHtml() {
    var admin = canManageNotices();
    var total = state.notices.length;
    var hasMore = !state.showAllNotices && total > NOTICES_INITIAL_LIMIT;
    var visibleNotices = state.showAllNotices ? state.notices : state.notices.slice(0, NOTICES_INITIAL_LIMIT);

    var editingNotice = null;
    if (admin && state.editingNoticeId) {
      editingNotice = state.notices.find(function (item) { return String(item.id) === String(state.editingNoticeId); }) || null;
    }
    var showForm = admin && (state.noticeFormOpen || !!editingNotice);

    var listHtml = '';
    if (!total) {
      listHtml = '<div class="notice-empty">Nenhum aviso publicado no mural no momento.</div>';
    } else {
      listHtml = '<div class="notices-list">' + visibleNotices.map(renderNoticeItemHtml).join('') + '</div>';
    }

    var moreHtml = '';
    if (hasMore) {
      var remaining = total - NOTICES_INITIAL_LIMIT;
      moreHtml = (
        '<div class="notices-more-wrap">' +
          '<button type="button" class="btn btn-sm" id="btn-toggle-notices">' +
            'Ver mais avisos (' + remaining + ' ' + (remaining === 1 ? 'restante' : 'restantes') + ')' +
          '</button>' +
        '</div>'
      );
    } else if (state.showAllNotices && total > NOTICES_INITIAL_LIMIT) {
      moreHtml = (
        '<div class="notices-more-wrap">' +
          '<button type="button" class="btn btn-sm" id="btn-toggle-notices">Mostrar menos avisos</button>' +
        '</div>'
      );
    }

    return (
      '<section class="board" aria-label="Mural de avisos">' +
        '<div class="board-head">' +
          '<div class="board-title-wrap">' +
            '<span class="board-icon">' + ICONS.megafone + '</span>' +
            '<div>' +
              '<h3>Mural de Avisos</h3>' +
              '<p class="board-sub">Comunicados e recados importantes publicados pela administração.</p>' +
            '</div>' +
          '</div>' +
          (admin && !showForm ? '<button type="button" class="btn btn-primary btn-sm" id="btn-new-notice">+ Novo aviso</button>' : '') +
        '</div>' +
        (showForm ? renderNoticeFormHtml(editingNotice) : '') +
        listHtml +
        moreHtml +
      '</section>'
    );
  }

  function bindNoticesEvents(container) {
    var btnNew = $('#btn-new-notice', container);
    if (btnNew) {
      btnNew.addEventListener('click', function () {
        state.editingNoticeId = null;
        state.noticeFormOpen = true;
        renderRoute();
        setTimeout(function () {
          var t = $('#notice-title');
          if (t) t.focus();
        }, 30);
      });
    }

    var btnToggleMore = $('#btn-toggle-notices', container);
    if (btnToggleMore) {
      btnToggleMore.addEventListener('click', function () {
        state.showAllNotices = !state.showAllNotices;
        renderRoute();
      });
    }

    var btnCancel = $('#notice-cancel', container);
    if (btnCancel) {
      btnCancel.addEventListener('click', function () {
        state.editingNoticeId = null;
        state.noticeFormOpen = false;
        renderRoute();
      });
    }

    var form = $('#notice-form', container);
    if (form) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        if (!canManageNotices()) return;

        var title = $('#notice-title').value.trim();
        var body = $('#notice-body').value.trim();
        var pinned = $('#notice-pinned').checked;
        var errEl = $('#notice-error');

        if (!title || !body) {
          errEl.textContent = 'Preencha o título e a mensagem do aviso.';
          errEl.hidden = false;
          return;
        }
        errEl.hidden = true;

        var submitBtn = $('#notice-submit');
        submitBtn.disabled = true;

        var authorName = (state.profile && (state.profile.full_name || state.profile.email)) || 'Administração';
        var nowIso = new Date().toISOString();
        var res;

        if (state.editingNoticeId) {
          res = await sb.from('notices').update({
            title: title,
            body: body,
            pinned: pinned,
            updated_at: nowIso
          }).eq('id', state.editingNoticeId);
        } else {
          res = await sb.from('notices').insert({
            title: title,
            body: body,
            pinned: pinned,
            author_name: authorName,
            created_by: state.session && state.session.user ? state.session.user.id : null,
            created_at: nowIso,
            updated_at: nowIso
          });
        }

        submitBtn.disabled = false;

        if (res.error) {
          errEl.textContent = res.error.message || 'Não foi possível salvar o aviso.';
          errEl.hidden = false;
          return;
        }

        state.editingNoticeId = null;
        state.noticeFormOpen = false;
        toast(res && !state.editingNoticeId ? 'Aviso salvo no mural.' : 'Aviso publicado no mural.', 'success');
        await loadNotices();
        renderRoute();
      });
    }

    $$('.btn-notice-pin', container).forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (!canManageNotices()) return;
        var id = btn.getAttribute('data-id');
        var notice = state.notices.find(function (n) { return String(n.id) === String(id); });
        if (!notice) return;
        var res = await sb.from('notices').update({
          pinned: !notice.pinned,
          updated_at: new Date().toISOString()
        }).eq('id', id);
        if (res.error) { toast(res.error.message, 'error'); return; }
        toast(!notice.pinned ? 'Aviso fixado no topo.' : 'Aviso desafixado.', 'success');
        await loadNotices();
        renderRoute();
      });
    });

    $$('.btn-notice-edit', container).forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!canManageNotices()) return;
        state.editingNoticeId = btn.getAttribute('data-id');
        state.noticeFormOpen = true;
        renderRoute();
        setTimeout(function () {
          var t = $('#notice-title');
          if (t) t.focus();
        }, 30);
      });
    });

    $$('.btn-notice-del', container).forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (!canManageNotices()) return;
        if (!confirm('Excluir este aviso do mural?')) return;
        var id = btn.getAttribute('data-id');
        var res = await sb.from('notices').delete().eq('id', id);
        if (res.error) { toast(res.error.message, 'error'); return; }
        if (String(state.editingNoticeId) === String(id)) state.editingNoticeId = null;
        toast('Aviso removido.', 'success');
        await loadNotices();
        renderRoute();
      });
    });
  }

  /* ---------- Filtragem, Catalogação e Cards ---------- */
  function filterMaterials(list, opts) {
    opts = opts || {};
    var q = ((opts.query !== undefined ? opts.query : state.globalQuery) || '').trim().toLowerCase();
    var cat = opts.category || 'all';
    var sort = opts.sort || 'newest';

    var out = list.filter(function (m) {
      if (cat !== 'all' && m.category !== cat) return false;
      if (!q) return true;
      var hay = [
        m.title, m.description, m.student_notes, m.author_name, m.category,
        m.subject, m.semester, m.professor, m.authors, m.keywords,
        m.course_level, m.resource_type, m.reference_note
      ].filter(Boolean).join(' ').toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    out.sort(function (a, b) {
      if (sort === 'oldest') return new Date(a.created_at) - new Date(b.created_at);
      if (sort === 'title') return (a.title || '').localeCompare(b.title || '', 'pt-BR');
      return new Date(b.created_at) - new Date(a.created_at);
    });

    return out;
  }

  function hasCatalogDetails(m) {
    return !!(
      m.student_notes || m.subject || m.semester || m.professor ||
      m.course_level || m.resource_type || m.authors || m.publication_year ||
      m.keywords || m.reference_note
    );
  }

  function renderDetailsPanelHtml(m) {
    var rows = [];
    if (m.student_notes) rows.push('<div class="detail-row"><strong>Orientação para o aluno</strong><span>' + escapeHtml(m.student_notes) + '</span></div>');
    if (m.subject) rows.push('<div class="detail-row"><strong>Disciplina / Componente</strong><span>' + escapeHtml(m.subject) + '</span></div>');
    if (m.semester) rows.push('<div class="detail-row"><strong>Período / Semestre</strong><span>' + escapeHtml(m.semester) + '</span></div>');
    if (m.professor) rows.push('<div class="detail-row"><strong>Docente / Responsável</strong><span>' + escapeHtml(m.professor) + '</span></div>');
    if (m.course_level) rows.push('<div class="detail-row"><strong>Nível / Modalidade</strong><span>' + escapeHtml(m.course_level) + '</span></div>');
    if (m.resource_type) rows.push('<div class="detail-row"><strong>Tipo de recurso</strong><span>' + escapeHtml(m.resource_type) + '</span></div>');
    if (m.authors) rows.push('<div class="detail-row"><strong>Autoria</strong><span>' + escapeHtml(m.authors) + '</span></div>');
    if (m.publication_year) rows.push('<div class="detail-row"><strong>Ano de publicação</strong><span>' + escapeHtml(String(m.publication_year)) + '</span></div>');
    if (m.keywords) rows.push('<div class="detail-row"><strong>Palavras-chave</strong><span>' + escapeHtml(m.keywords) + '</span></div>');
    if (m.reference_note) rows.push('<div class="detail-row"><strong>Referência / Observação</strong><span>' + escapeHtml(m.reference_note) + '</span></div>');
    if (!rows.length) return '';
    return '<div class="card-details" id="details-' + escapeAttr(m.id) + '">' + rows.join('') + '</div>';
  }

  function renderCard(m) {
    var cat = CAT_MAP[m.category] || { slug: m.category, label: m.category || 'Material' };
    var icon = ICONS[m.category] || ICONS.publicacoes;
    var imgUrl = getMaterialImageUrl(m);
    var fileHref = sanitizeUrl(m.file_url) || sanitizeUrl(m.external_url);
    var isPrivate = m.visibility === 'private';
    var hasDetails = hasCatalogDetails(m);
    var isExpanded = !!state.expandedDetails[m.id];

    var coverContent;
    if (imgUrl) {
      coverContent = '<img src="' + escapeAttr(imgUrl) + '" alt="' + escapeAttr(m.title) + '" loading="lazy" />';
    } else {
      coverContent = icon;
    }

    var actionBtn = '';
    if (imgUrl) {
      actionBtn = '<button type="button" class="btn btn-primary btn-sm btn-main btn-view-image" data-id="' + escapeAttr(m.id) + '">' + ICONS.eye + ' Ver imagem</button>';
      if (fileHref && fileHref !== imgUrl) {
        actionBtn += '<a class="btn btn-sm" href="' + escapeAttr(fileHref) + '" target="_blank" rel="noopener noreferrer">Abrir link</a>';
      }
    } else if (fileHref) {
      actionBtn = '<a class="btn btn-primary btn-sm btn-main" href="' + escapeAttr(fileHref) + '" target="_blank" rel="noopener noreferrer">Abrir material</a>';
    }

    var detailsBtn = hasDetails
      ? '<button type="button" class="btn btn-sm btn-details" data-id="' + escapeAttr(m.id) + '" aria-expanded="' + (isExpanded ? 'true' : 'false') + '" aria-controls="details-' + escapeAttr(m.id) + '">' + (isExpanded ? 'Ocultar info' : 'Mais info') + '</button>'
      : '';

    var delBtn = canModifyMaterial(m)
      ? '<button type="button" class="btn btn-danger btn-sm btn-del" data-id="' + escapeAttr(m.id) + '" aria-label="Excluir material">Excluir</button>'
      : '';

    return (
      '<article class="card" data-cat="' + escapeAttr(m.category) + '">' +
        '<div class="card-cover' + (imgUrl ? ' is-viewable' : '') + '"' + (imgUrl ? ' data-view-id="' + escapeAttr(m.id) + '" title="Clique para ampliar no site"' : '') + '>' +
          coverContent +
          '<span class="badge">' + icon + escapeHtml(cat.label) + '</span>' +
          (isPrivate ? '<span class="badge badge-private">Restrito</span>' : '') +
        '</div>' +
        '<div class="card-body">' +
          '<h3>' + escapeHtml(m.title) + '</h3>' +
          (m.description ? '<p class="desc">' + escapeHtml(m.description) + '</p>' : '') +
          '<div class="meta">' +
            (m.author_name ? '<span>Por ' + escapeHtml(m.author_name) + '</span>' : '') +
            (m.subject ? '<span>' + escapeHtml(m.subject) + '</span>' : '') +
            (m.created_at ? '<span>' + escapeHtml(formatDate(m.created_at)) + '</span>' : '') +
            (m.file_size ? '<span>' + escapeHtml(formatBytes(m.file_size)) + '</span>' : '') +
          '</div>' +
          (isExpanded ? renderDetailsPanelHtml(m) : '') +
        '</div>' +
        '<div class="card-actions">' + actionBtn + detailsBtn + delBtn + '</div>' +
      '</article>'
    );
  }

  function renderGrid(materials, emptyTitle, emptyMsg) {
    if (!materials.length) {
      return (
        '<div class="empty">' +
          '<h3>' + escapeHtml(emptyTitle || 'Nenhum material encontrado') + '</h3>' +
          '<p>' + escapeHtml(emptyMsg || 'Tente outro termo de busca ou envie um novo material para esta seção.') + '</p>' +
        '</div>'
      );
    }
    return materials.map(renderCard).join('');
  }

  function bindGridEvents(container, onAfterDelete) {
    $$('.btn-view-image, .card-cover.is-viewable', container).forEach(function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-id') || el.getAttribute('data-view-id');
        var item = state.materials.find(function (m) { return String(m.id) === String(id); });
        if (item && getMaterialImageUrl(item)) {
          openImageViewer(item);
        }
      });
    });

    $$('.btn-details', container).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-id');
        state.expandedDetails[id] = !state.expandedDetails[id];
        renderRoute();
      });
    });

    $$('.btn-del', container).forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var id = btn.getAttribute('data-id');
        var item = state.materials.find(function (m) { return String(m.id) === String(id); });
        if (!canModifyMaterial(item)) {
          toast('Você não tem permissão para excluir este item.', 'error');
          return;
        }
        if (!confirm('Excluir este material permanentemente?')) return;
        btn.disabled = true;
        var paths = [item.file_path, item.cover_path].filter(Boolean);
        if (paths.length) {
          await sb.storage.from(BUCKET).remove(paths);
        }
        var res = await sb.from('materials').delete().eq('id', id);
        if (res.error) {
          toast('Erro ao excluir: ' + res.error.message, 'error');
          btn.disabled = false;
          return;
        }
        toast('Material excluído.', 'success');
        await loadMaterials();
        await loadPendingCount();
        updateChrome();
        if (typeof onAfterDelete === 'function') onAfterDelete();
        else renderRoute();
      });
    });
  }

  /* ---------- Páginas ---------- */
  function renderHome() {
    var activeCat = state.homeCategory || 'all';
    var filtered = filterMaterials(state.materials, { category: activeCat, sort: 'newest' });
    var greetingName = (state.profile && state.profile.full_name) || (state.visitor && state.visitor.name) || '';

    var shortcutsHtml = CATEGORIES.map(function (c) {
      return (
        '<a class="shortcut" href="#/' + c.slug + '" data-cat="' + c.slug + '">' +
          '<span class="shortcut-icon">' + ICONS[c.slug] + '</span>' +
          '<span class="shortcut-text"><strong>' + escapeHtml(c.label) + '</strong><small>Ver acervo</small></span>' +
        '</a>'
      );
    }).join('');

    var pillsHtml = '<button type="button" class="pill-btn' + (activeCat === 'all' ? ' active' : '') + '" data-pill="all">Todas as áreas</button>' +
      CATEGORIES.map(function (c) {
        return (
          '<button type="button" class="pill-btn' + (activeCat === c.slug ? ' active' : '') + '" data-pill="' + c.slug + '">' +
            ICONS[c.slug] + escapeHtml(c.label) +
          '</button>'
        );
      }).join('');

    return (
      '<section class="page">' +
        '<div class="page-head hero-banner">' +
          '<div>' +
            '<p class="eyebrow">Campus III · Letras' + (greetingName ? ' · Olá, ' + escapeHtml(greetingName.split(' ')[0]) : '') + '</p>' +
            '<h2>Tudo em um só lugar</h2>' +
            '<p class="lead">Avisos e materiais compartilhados pelo Blog de Letras Campus III.</p>' +
          '</div>' +
          '<a class="btn btn-primary" href="#/enviar">+ Enviar material</a>' +
        '</div>' +
        renderNoticesBoardHtml() +
        '<div class="shortcuts">' + shortcutsHtml + '</div>' +
        '<div class="category-pills" role="tablist" aria-label="Filtrar materiais por área">' + pillsHtml + '</div>' +
        '<div class="list-head">' +
          '<p class="count" id="home-count">' + filtered.length + (filtered.length === 1 ? ' material' : ' materiais') + '</p>' +
        '</div>' +
        '<div class="grid" id="home-grid">' + renderGrid(filtered) + '</div>' +
      '</section>'
    );
  }

  function bindHomeEvents(container) {
    bindNoticesEvents(container);

    $$('.pill-btn', container).forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.homeCategory = btn.getAttribute('data-pill') || 'all';
        renderRoute();
      });
    });

    bindGridEvents(container);
  }

  function renderCategoryPage(slug) {
    var cat = CAT_MAP[slug];
    var list = filterMaterials(state.materials, { category: slug, sort: 'newest' });

    return (
      '<section class="page">' +
        '<div class="page-head hero-banner">' +
          '<div>' +
            '<p class="eyebrow">Categoria · Letras Campus III</p>' +
            '<h2>' + escapeHtml(cat.label) + '</h2>' +
            '<p class="lead">' + escapeHtml(cat.desc) + '</p>' +
          '</div>' +
          '<a class="btn btn-primary" href="#/enviar?cat=' + encodeURIComponent(slug) + '">+ Enviar em ' + escapeHtml(cat.label) + '</a>' +
        '</div>' +
        '<div class="toolbar">' +
          '<div class="search">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>' +
            '<input id="cat-search" type="search" placeholder="Filtrar em ' + escapeAttr(cat.label) + '..." value="' + escapeAttr(state.globalQuery) + '" />' +
          '</div>' +
          '<select id="cat-sort" aria-label="Ordenar materiais">' +
            '<option value="newest">Mais recentes</option>' +
            '<option value="oldest">Mais antigos</option>' +
            '<option value="title">Título (A–Z)</option>' +
          '</select>' +
        '</div>' +
        '<p class="count" id="cat-count"></p>' +
        '<div class="grid" id="cat-grid"></div>' +
      '</section>'
    );
  }

  function bindCategoryEvents(container, slug) {
    var searchInput = $('#cat-search', container);
    var sortSelect = $('#cat-sort', container);
    var grid = $('#cat-grid', container);
    var count = $('#cat-count', container);

    function updateList() {
      var items = filterMaterials(state.materials, {
        category: slug,
        query: searchInput.value,
        sort: sortSelect.value
      });
      count.textContent = items.length + (items.length === 1 ? ' material encontrado' : ' materiais encontrados');
      grid.innerHTML = renderGrid(items);
      bindGridEvents(grid, updateList);
    }

    searchInput.addEventListener('input', function () {
      state.globalQuery = searchInput.value;
      $('#global-search').value = searchInput.value;
      updateList();
    });
    sortSelect.addEventListener('change', updateList);
    updateList();
  }

  function renderSobre() {
    return (
      '<section class="page narrow">' +
        '<div class="page-head hero-banner">' +
          '<div>' +
            '<p class="eyebrow">Sobre o projeto</p>' +
            '<h2>Blog letras campus III</h2>' +
            '<p class="lead">Espaço colaborativo de organização e compartilhamento de materiais acadêmicos e culturais do curso de Letras.</p>' +
          '</div>' +
        '</div>' +
        '<div class="panel prose">' +
          '<h3>Como funciona o acervo</h3>' +
          '<ul>' +
            '<li><strong>Categorias temáticas:</strong> Pesquisa, Extensão, Estágio, TCC, Enade, Eventos, Publicações e Jogos.</li>' +
            '<li><strong>Visualização no site:</strong> materiais com imagem podem ser ampliados diretamente no visualizador com as informações de contexto.</li>' +
            '<li><strong>Catalogação para o aluno:</strong> os envios podem incluir orientações de estudo, disciplina, período, docente e referências.</li>' +
          '</ul>' +
          '<h3>Regras de publicação</h3>' +
          '<ul>' +
            '<li>Publique apenas materiais pertinentes às atividades acadêmicas e culturais do Campus III.</li>' +
            '<li>Respeite direitos autorais, licenças abertas e dados pessoais de terceiros.</li>' +
          '</ul>' +
        '</div>' +
      '</section>'
    );
  }

  function renderEnviar() {
    var hash = window.location.hash || '';
    var qIndex = hash.indexOf('?');
    var preCat = 'pesquisa';
    if (qIndex !== -1) {
      var params = new URLSearchParams(hash.slice(qIndex + 1));
      var c = params.get('cat');
      if (c && CAT_MAP[c]) preCat = c;
    }

    var catOptions = CATEGORIES.map(function (c) {
      return '<option value="' + c.slug + '"' + (c.slug === preCat ? ' selected' : '') + '>' + escapeHtml(c.label) + '</option>';
    }).join('');

    var defaultAuthor = (state.profile && (state.profile.full_name || state.profile.email)) || (state.visitor && state.visitor.name) || '';

    var visibilitySection = '';
    if (isApproved()) {
      visibilitySection = (
        '<div class="field">' +
          '<label>Visibilidade</label>' +
          '<div class="visibility-group">' +
            '<label class="vis-option">' +
              '<input type="radio" name="visibility" value="public" checked />' +
              '<span><strong>Público</strong><small>Visível para qualquer visitante do acervo.</small></span>' +
            '</label>' +
            '<label class="vis-option">' +
              '<input type="radio" name="visibility" value="private" />' +
              '<span><strong>Restrito</strong><small>Visível apenas para usuários selecionados e admins.</small></span>' +
            '</label>' +
          '</div>' +
        '</div>' +
        '<div id="private-users-box" class="private-box" hidden>' +
          '<label style="margin-bottom: .4rem; display: block;">Usuários autorizados</label>' +
          '<div id="users-checklist" class="users-checklist"><p class="hint">Carregando usuários...</p></div>' +
        '</div>'
      );
    }

    return (
      '<section class="page narrow">' +
        '<div class="page-head hero-banner">' +
          '<div>' +
            '<p class="eyebrow">Contribuição ao acervo</p>' +
            '<h2>Enviar material</h2>' +
            '<p class="lead">Adicione arquivos, imagens ou links úteis para os estudantes e docentes de Letras.</p>' +
          '</div>' +
        '</div>' +
        '<form id="send-form" class="panel" novalidate>' +
          '<div class="field-grid-2">' +
            '<div class="field">' +
              '<label for="m-category">Categoria *</label>' +
              '<select id="m-category" required>' + catOptions + '</select>' +
            '</div>' +
            '<div class="field">' +
              '<label for="m-author">Seu nome / autoria *</label>' +
              '<input id="m-author" type="text" required value="' + escapeAttr(defaultAuthor) + '" placeholder="Ex.: Ana Silva ou Prof. Carlos" />' +
            '</div>' +
          '</div>' +

          '<div class="field">' +
            '<label for="m-title">Título do material *</label>' +
            '<input id="m-title" type="text" required maxlength="160" placeholder="Ex.: Roteiro de Estágio Supervisionado II" />' +
          '</div>' +

          '<div class="field">' +
            '<label for="m-desc">Descrição curta *</label>' +
            '<textarea id="m-desc" required maxlength="1000" placeholder="Resumo direto do que trata este material..."></textarea>' +
          '</div>' +

          '<fieldset class="catalog-fieldset">' +
            '<legend>Contexto e orientação para o aluno <small>(opcional, mas ajuda muito)</small></legend>' +
            '<div class="field">' +
              '<label for="m-student-notes">O que o aluno precisa saber sobre este arquivo?</label>' +
              '<textarea id="m-student-notes" maxlength="1200" placeholder="Ex.: Leia a partir da página 12, preencha apenas os campos em destaque e entregue até o dia 15..."></textarea>' +
            '</div>' +
            '<div class="field-grid-3">' +
              '<div class="field">' +
                '<label for="m-subject">Disciplina / Componente</label>' +
                '<input id="m-subject" type="text" placeholder="Ex.: Sintaxe do Português" />' +
              '</div>' +
              '<div class="field">' +
                '<label for="m-semester">Período / Semestre</label>' +
                '<input id="m-semester" type="text" placeholder="Ex.: 2026.2 / 5º período" />' +
              '</div>' +
              '<div class="field">' +
                '<label for="m-professor">Docente / Responsável</label>' +
                '<input id="m-professor" type="text" placeholder="Ex.: Profa. Helena" />' +
              '</div>' +
            '</div>' +
            '<div class="field-grid-3">' +
              '<div class="field">' +
                '<label for="m-level">Nível / Modalidade</label>' +
                '<input id="m-level" type="text" placeholder="Ex.: Graduação / Licenciatura" />' +
              '</div>' +
              '<div class="field">' +
                '<label for="m-type">Tipo de recurso</label>' +
                '<input id="m-type" type="text" placeholder="Ex.: PDF, Planilha, Cartaz, Slide" />' +
              '</div>' +
              '<div class="field">' +
                '<label for="m-year">Ano</label>' +
                '<input id="m-year" type="number" min="1900" max="2100" placeholder="2026" />' +
              '</div>' +
            '</div>' +
            '<div class="field-grid-2">' +
              '<div class="field">' +
                '<label for="m-authors">Autores citados</label>' +
                '<input id="m-authors" type="text" placeholder="Ex.: Bakhtin, Geraldi..." />' +
              '</div>' +
              '<div class="field">' +
                '<label for="m-keywords">Palavras-chave</label>' +
                '<input id="m-keywords" type="text" placeholder="Ex.: estágio, regência, avaliação" />' +
              '</div>' +
            '</div>' +
            '<div class="field" style="margin-bottom: 0;">' +
              '<label for="m-reference">Referência ou observação extra</label>' +
              '<input id="m-reference" type="text" placeholder="Fonte original, local de entrega ou observação adicional" />' +
            '</div>' +
          '</fieldset>' +

          '<div class="field">' +
            '<label for="m-file">Arquivo ou imagem (até 50 MB)</label>' +
            '<input id="m-file" type="file" />' +
            '<div id="file-preview" class="file-preview" hidden><span id="file-name"></span><button type="button" class="btn btn-sm" id="clear-file">Remover</button></div>' +
          '</div>' +

          '<div class="field">' +
            '<label for="m-url">Ou link externo (Drive, YouTube, artigo, etc.)</label>' +
            '<input id="m-url" type="url" placeholder="https://..." />' +
          '</div>' +

          '<div class="field">' +
            '<label for="m-cover">Imagem de capa / visualização no site (até 5 MB)</label>' +
            '<input id="m-cover" type="file" accept="image/*" />' +
            '<span class="hint">Se enviar uma imagem aqui ou no campo de arquivo, o aluno poderá abri-la ampliada direto no site.</span>' +
            '<div id="cover-preview" class="cover-preview" hidden><img id="cover-img" alt="Prévia da capa" /><button type="button" class="btn btn-sm" id="clear-cover">Remover</button></div>' +
          '</div>' +

          visibilitySection +

          '<p id="send-error" class="form-error" role="alert" hidden></p>' +
          '<div class="form-actions">' +
            '<button type="submit" class="btn btn-primary" id="send-submit">Enviar material</button>' +
            '<a class="btn" href="#/home">Cancelar</a>' +
          '</div>' +
        '</form>' +
      '</section>'
    );
  }

  function sanitizeStorageName(name) {
    return String(name || 'arquivo').replace(/[^a-zA-Z0-9._-]/g, '_');
  }

  async function uploadToBucket(file, folder) {
    var path = folder + '/' + Date.now() + '_' + Math.random().toString(36).slice(2, 8) + '_' + sanitizeStorageName(file.name);
    var up = await sb.storage.from(BUCKET).upload(path, file, { upsert: false });
    if (up.error) throw new Error(up.error.message || 'Falha ao enviar arquivo para o Storage.');
    var pub = sb.storage.from(BUCKET).getPublicUrl(path);
    return {
      path: path,
      url: pub && pub.data ? pub.data.publicUrl : null
    };
  }

  function bindEnviarEvents(container) {
    var form = $('#send-form', container);
    var fileInput = $('#m-file', container);
    var coverInput = $('#m-cover', container);
    var filePreview = $('#file-preview', container);
    var fileNameEl = $('#file-name', container);
    var clearFileBtn = $('#clear-file', container);
    var coverPreview = $('#cover-preview', container);
    var coverImg = $('#cover-img', container);
    var clearCoverBtn = $('#clear-cover', container);
    var errEl = $('#send-error', container);
    var submitBtn = $('#send-submit', container);

    fileInput.addEventListener('change', function () {
      var f = fileInput.files && fileInput.files[0];
      if (!f) { filePreview.hidden = true; return; }
      if (f.size > MAX_FILE_BYTES) {
        toast('O arquivo excede o limite de 50 MB.', 'error');
        fileInput.value = '';
        filePreview.hidden = true;
        return;
      }
      fileNameEl.textContent = f.name + ' (' + formatBytes(f.size) + ')';
      filePreview.hidden = false;
    });

    clearFileBtn.addEventListener('click', function () {
      fileInput.value = '';
      filePreview.hidden = true;
    });

    coverInput.addEventListener('change', function () {
      var f = coverInput.files && coverInput.files[0];
      if (!f) { coverPreview.hidden = true; return; }
      if (f.size > MAX_COVER_BYTES) {
        toast('A imagem de capa excede o limite de 5 MB.', 'error');
        coverInput.value = '';
        coverPreview.hidden = true;
        return;
      }
      var reader = new FileReader();
      reader.onload = function (ev) {
        coverImg.src = ev.target.result;
        coverPreview.hidden = false;
      };
      reader.readAsDataURL(f);
    });

    clearCoverBtn.addEventListener('click', function () {
      coverInput.value = '';
      coverImg.src = '';
      coverPreview.hidden = true;
    });

    var privateBox = $('#private-users-box', container);
    var checklist = $('#users-checklist', container);
    $$('input[name="visibility"]', container).forEach(function (radio) {
      radio.addEventListener('change', async function () {
        var isPriv = radio.value === 'private' && radio.checked;
        privateBox.hidden = !isPriv;
        if (isPriv && checklist.getAttribute('data-loaded') !== '1') {
          var res = await sb.from('profiles').select('id, full_name, email').eq('approved', true).order('full_name');
          var users = res.data || [];
          if (!users.length) {
            checklist.innerHTML = '<p class="hint">Nenhum usuário aprovado encontrado.</p>';
          } else {
            checklist.innerHTML = users.map(function (u) {
              return (
                '<label class="user-check-item">' +
                  '<input type="checkbox" name="allowed_user" value="' + escapeAttr(u.id) + '" />' +
                  '<span>' + escapeHtml(u.full_name || u.email) + (u.email ? ' <small style="color:var(--muted)">(' + escapeHtml(u.email) + ')</small>' : '') + '</span>' +
                '</label>'
              );
            }).join('');
          }
          checklist.setAttribute('data-loaded', '1');
        }
      });
    });

    async function executeSubmission(visitorObj) {
      errEl.hidden = true;
      var category = $('#m-category', container).value;
      var authorName = $('#m-author', container).value.trim();
      var title = $('#m-title', container).value.trim();
      var description = $('#m-desc', container).value.trim();
      var studentNotes = $('#m-student-notes', container).value.trim();
      var subject = $('#m-subject', container).value.trim();
      var semester = $('#m-semester', container).value.trim();
      var professor = $('#m-professor', container).value.trim();
      var courseLevel = $('#m-level', container).value.trim();
      var resourceType = $('#m-type', container).value.trim();
      var pubYearRaw = $('#m-year', container).value.trim();
      var authors = $('#m-authors', container).value.trim();
      var keywords = $('#m-keywords', container).value.trim();
      var referenceNote = $('#m-reference', container).value.trim();

      var file = fileInput.files && fileInput.files[0];
      var coverFile = coverInput.files && coverInput.files[0];
      var rawUrl = $('#m-url', container).value.trim();
      var safeUrl = rawUrl ? sanitizeUrl(rawUrl) : null;

      if (!title || !description || !authorName) {
        errEl.textContent = 'Preencha categoria, seu nome, título e descrição curta.';
        errEl.hidden = false;
        return;
      }

      if (rawUrl && !safeUrl) {
        errEl.textContent = 'Informe um link válido começando com http:// ou https://.';
        errEl.hidden = false;
        return;
      }

      if (!file && !safeUrl && !coverFile) {
        errEl.textContent = 'Envie um arquivo, uma imagem ou informe um link externo.';
        errEl.hidden = false;
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Enviando...';

      try {
        var uploadedFile = null;
        var uploadedCover = null;

        if (file) {
          uploadedFile = await uploadToBucket(file, 'files');
        }
        if (coverFile) {
          uploadedCover = await uploadToBucket(coverFile, 'covers');
        }

        var approvedNow = isApproved();
        var visibility = 'public';
        var allowedUsers = null;

        if (approvedNow) {
          var checkedVis = $('input[name="visibility"]:checked', container);
          visibility = checkedVis ? checkedVis.value : 'public';
          if (visibility === 'private') {
            var ids = $$('input[name="allowed_user"]:checked', container).map(function (cb) { return cb.value; });
            if (state.session && state.session.user && ids.indexOf(state.session.user.id) === -1) {
              ids.push(state.session.user.id);
            }
            allowedUsers = ids;
          }
        }

        var payload = {
          category: category,
          title: title,
          description: description,
          student_notes: studentNotes || null,
          subject: subject || null,
          semester: semester || null,
          professor: professor || null,
          course_level: courseLevel || null,
          resource_type: resourceType || null,
          publication_year: pubYearRaw ? parseInt(pubYearRaw, 10) : null,
          authors: authors || null,
          keywords: keywords || null,
          reference_note: referenceNote || null,
          author_name: authorName,
          file_url: uploadedFile ? uploadedFile.url : null,
          file_path: uploadedFile ? uploadedFile.path : null,
          file_name: file ? file.name : null,
          file_size: file ? file.size : null,
          external_url: safeUrl,
          cover_url: uploadedCover ? uploadedCover.url : null,
          cover_path: uploadedCover ? uploadedCover.path : null,
          visibility: visibility,
          allowed_users: allowedUsers,
          status: approvedNow ? 'approved' : 'pending',
          created_by: state.session && state.session.user ? state.session.user.id : null,
          submitter_name: visitorObj ? visitorObj.name : authorName,
          submitter_email: visitorObj && visitorObj.email ? visitorObj.email : (state.profile ? state.profile.email : null),
          submitter_whatsapp: visitorObj && visitorObj.whatsapp ? visitorObj.whatsapp : (state.profile ? state.profile.whatsapp : null)
        };

        var ins = await sb.from('materials').insert(payload);
        if (ins.error) {
          throw new Error(ins.error.message || 'Não foi possível salvar o material.');
        }

        await refreshAll();

        if (approvedNow) {
          toast('Material publicado no acervo!', 'success');
          setRoute(category);
        } else {
          toast('Material enviado para aprovação da administração.', 'success');
          setRoute('home');
        }
      } catch (err) {
        errEl.textContent = err.message || 'Erro ao enviar material.';
        errEl.hidden = false;
        submitBtn.disabled = false;
        submitBtn.textContent = 'Enviar material';
      }
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (isApproved()) {
        executeSubmission(state.visitor || {
          name: state.profile.full_name || state.profile.email,
          email: state.profile.email
        });
        return;
      }
      if (state.visitor && state.visitor.name) {
        executeSubmission(state.visitor);
        return;
      }
      openVisitorModal(function (v) {
        executeSubmission(v);
      });
    });
  }

  /* ---------- Diretório de Integrantes (ADM) ---------- */
  function renderIntegrantes() {
    var profiles = state.profilesList || [];
    var visitors = state.visitorsList || [];
    var totalAdmins = profiles.filter(function (p) { return p.role === 'admin'; }).length;
    var totalApproved = profiles.filter(function (p) { return p.approved; }).length;
    var totalPending = profiles.filter(function (p) { return !p.approved; }).length;

    var profileCards = profiles.map(function (p) {
      var isAdm = p.role === 'admin';
      var isPend = !p.approved;
      var cardCls = 'member-card' + (isAdm ? ' is-admin' : (isPend ? ' is-pending' : ''));
      var waHref = formatWhatsappHref(p.whatsapp);

      return (
        '<article class="' + cardCls + '">' +
          '<div>' +
            '<div class="member-top">' +
              '<div class="member-avatar">' + escapeHtml(getInitials(p.full_name, p.email)) + '</div>' +
              '<div class="member-info">' +
                '<h3>' + escapeHtml(p.full_name || 'Sem nome') + '</h3>' +
                '<div class="member-badges">' +
                  (isAdm ? '<span class="role-pill admin">Admin</span>' : '') +
                  (p.approved
                    ? '<span class="role-pill approved">Aprovado</span>'
                    : '<span class="role-pill pending">Pendente</span>') +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="member-contacts" style="margin-top: .85rem;">' +
              '<div class="contact-row">' + ICONS.mail + '<span>' + escapeHtml(p.email || 'Sem e-mail') + '</span></div>' +
              '<div class="contact-row">' + ICONS.phone + '<span>' + escapeHtml(p.whatsapp || 'WhatsApp não informado') + '</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="member-actions">' +
            (!p.approved ? '<button type="button" class="btn btn-primary btn-sm btn-m-approve" data-id="' + escapeAttr(p.id) + '">Aprovar</button>' : '') +
            '<button type="button" class="btn btn-sm btn-m-role" data-id="' + escapeAttr(p.id) + '" data-role="' + (isAdm ? 'user' : 'admin') + '">' + (isAdm ? 'Tornar comum' : 'Tornar admin') + '</button>' +
            (waHref ? '<a class="btn btn-whatsapp btn-sm" href="' + escapeAttr(waHref) + '" target="_blank" rel="noopener noreferrer">WhatsApp</a>' : '') +
          '</div>' +
        '</article>'
      );
    }).join('');

    var visitorCards = visitors.map(function (v) {
      var waHref = formatWhatsappHref(v.whatsapp);
      return (
        '<article class="member-card">' +
          '<div>' +
            '<div class="member-top">' +
              '<div class="member-avatar">' + escapeHtml(getInitials(v.name, v.email)) + '</div>' +
              '<div class="member-info">' +
                '<h3>' + escapeHtml(v.name || 'Visitante') + '</h3>' +
                '<div class="member-badges"><span class="role-pill visitor">Visitante</span></div>' +
              '</div>' +
            '</div>' +
            '<div class="member-contacts" style="margin-top: .85rem;">' +
              '<div class="contact-row">' + ICONS.mail + '<span>' + escapeHtml(v.email || 'Sem e-mail') + '</span></div>' +
              '<div class="contact-row">' + ICONS.phone + '<span>' + escapeHtml(v.whatsapp || 'WhatsApp não informado') + '</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="member-actions">' +
            (waHref ? '<a class="btn btn-whatsapp btn-sm" href="' + escapeAttr(waHref) + '" target="_blank" rel="noopener noreferrer">WhatsApp</a>' : '') +
            '<button type="button" class="btn btn-danger btn-sm btn-v-del" data-id="' + escapeAttr(v.id) + '">Remover</button>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    return (
      '<section class="page">' +
        '<div class="page-head hero-banner">' +
          '<div>' +
            '<p class="eyebrow">Área Administrativa · Exclusiva</p>' +
            '<h2>Integrantes</h2>' +
            '<p class="lead">Contas cadastradas, permissões de administração e identificações de colaboradores.</p>' +
          '</div>' +
        '</div>' +
        '<div class="folder-shell">' +
          '<div class="folder-tab">' + ICONS.folder + ' Diretório de Integrantes</div>' +
          '<div class="folder-body">' +
            '<div class="stats-row">' +
              '<div class="stat-box accent-2"><strong>' + totalAdmins + '</strong><span>Administradores</span></div>' +
              '<div class="stat-box accent-1"><strong>' + totalApproved + '</strong><span>Aprovados</span></div>' +
              '<div class="stat-box"><strong>' + totalPending + '</strong><span>Pendentes</span></div>' +
              '<div class="stat-box"><strong>' + visitors.length + '</strong><span>Visitantes</span></div>' +
            '</div>' +
            '<div class="members-grid">' + (profileCards || '<div class="empty"><h3>Nenhuma conta encontrada</h3></div>') + '</div>' +
            (visitors.length ? (
              '<div style="margin-top: 2rem;">' +
                '<h3 style="margin-bottom: 1rem;">Registros de visitantes ao enviar material</h3>' +
                '<div class="members-grid">' + visitorCards + '</div>' +
              '</div>'
            ) : '') +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  function bindIntegrantesEvents(container) {
    $$('.btn-m-approve', container).forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var id = btn.getAttribute('data-id');
        var res = await sb.from('profiles').update({ approved: true }).eq('id', id);
        if (res.error) { toast(res.error.message, 'error'); return; }
        toast('Usuário aprovado!', 'success');
        await loadAllUsers();
        await loadPendingCount();
        updateChrome();
        renderRoute();
      });
    });

    $$('.btn-m-role', container).forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var id = btn.getAttribute('data-id');
        var nextRole = btn.getAttribute('data-role');
        var res = await sb.from('profiles').update({ role: nextRole, approved: true }).eq('id', id);
        if (res.error) { toast(res.error.message, 'error'); return; }
        toast('Permissão atualizada para ' + nextRole + '.', 'success');
        await loadAllUsers();
        await loadPendingCount();
        updateChrome();
        renderRoute();
      });
    });

    $$('.btn-v-del', container).forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var id = btn.getAttribute('data-id');
        var res = await sb.from('visitor_identities').delete().eq('id', id);
        if (res.error) { toast(res.error.message, 'error'); return; }
        toast('Registro removido.', 'success');
        await loadAllUsers();
        renderRoute();
      });
    });
  }

  /* ---------- Moderação (ADM) ---------- */
  function renderModeracao() {
    var pendingProfiles = (state.profilesList || []).filter(function (p) { return !p.approved; });
    var pendingMaterials = (state.materials || []).filter(function (m) { return m.status === 'pending'; });

    var usersHtml = pendingProfiles.length
      ? pendingProfiles.map(function (p) {
          return (
            '<div class="pending-user-row">' +
              '<div>' +
                '<strong>' + escapeHtml(p.full_name || 'Sem nome') + '</strong>' +
                '<div class="hint">' + escapeHtml(p.email || '') + (p.whatsapp ? ' · ' + escapeHtml(p.whatsapp) : '') + '</div>' +
              '</div>' +
              '<div style="display:flex;gap:.45rem;flex-wrap:wrap;">' +
                '<button type="button" class="btn btn-primary btn-sm btn-mod-approve-user" data-id="' + escapeAttr(p.id) + '">Aprovar</button>' +
                '<button type="button" class="btn btn-danger btn-sm btn-mod-reject-user" data-id="' + escapeAttr(p.id) + '">Recusar</button>' +
              '</div>' +
            '</div>'
          );
        }).join('')
      : '<p class="hint">Nenhuma solicitação de conta pendente.</p>';

    var matsHtml = pendingMaterials.length
      ? '<div class="grid" style="margin-top:.75rem;">' + pendingMaterials.map(function (m) {
          var cat = CAT_MAP[m.category] || { label: m.category };
          return (
            '<article class="card" data-cat="' + escapeAttr(m.category) + '">' +
              '<div class="card-body">' +
                '<span class="hint">' + escapeHtml(cat.label) + ' · Enviado por ' + escapeHtml(m.author_name || 'Colaborador') + '</span>' +
                '<h3>' + escapeHtml(m.title) + '</h3>' +
                '<p class="desc">' + escapeHtml(m.description || '') + '</p>' +
              '</div>' +
              '<div class="card-actions">' +
                '<button type="button" class="btn btn-primary btn-sm btn-main btn-mod-approve-mat" data-id="' + escapeAttr(m.id) + '">Publicar</button>' +
                '<button type="button" class="btn btn-danger btn-sm btn-mod-del-mat" data-id="' + escapeAttr(m.id) + '">Excluir</button>' +
              '</div>' +
            '</article>'
          );
        }).join('') + '</div>'
      : '<p class="hint">Nenhum material aguardando aprovação.</p>';

    return (
      '<section class="page">' +
        '<div class="page-head hero-banner">' +
          '<div>' +
            '<p class="eyebrow">Área Administrativa · Exclusiva</p>' +
            '<h2>Moderação</h2>' +
            '<p class="lead">Aprove novos colaboradores e revise materiais enviados.</p>' +
          '</div>' +
        '</div>' +
        '<div class="panel" style="margin-bottom:1.25rem;">' +
          '<h3 style="margin-bottom:.85rem;">Contas pendentes (' + pendingProfiles.length + ')</h3>' +
          '<div class="pending-users-list">' + usersHtml + '</div>' +
        '</div>' +
        '<div class="panel">' +
          '<h3>Materiais pendentes (' + pendingMaterials.length + ')</h3>' +
          matsHtml +
        '</div>' +
      '</section>'
    );
  }

  function bindModeracaoEvents(container) {
    $$('.btn-mod-approve-user', container).forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var id = btn.getAttribute('data-id');
        var res = await sb.from('profiles').update({ approved: true }).eq('id', id);
        if (res.error) { toast(res.error.message, 'error'); return; }
        toast('Conta aprovada!', 'success');
        await loadAllUsers();
        await loadPendingCount();
        updateChrome();
        renderRoute();
      });
    });

    $$('.btn-mod-reject-user', container).forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var id = btn.getAttribute('data-id');
        var res = await sb.from('profiles').delete().eq('id', id);
        if (res.error) { toast(res.error.message, 'error'); return; }
        toast('Solicitação removida.', 'success');
        await loadAllUsers();
        await loadPendingCount();
        updateChrome();
        renderRoute();
      });
    });

    $$('.btn-mod-approve-mat', container).forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var id = btn.getAttribute('data-id');
        var res = await sb.from('materials').update({ status: 'approved' }).eq('id', id);
        if (res.error) { toast(res.error.message, 'error'); return; }
        toast('Material publicado!', 'success');
        await refreshAll();
        renderRoute();
      });
    });

    $$('.btn-mod-del-mat', container).forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var id = btn.getAttribute('data-id');
        var res = await sb.from('materials').delete().eq('id', id);
        if (res.error) { toast(res.error.message, 'error'); return; }
        toast('Material excluído.', 'success');
        await refreshAll();
        renderRoute();
      });
    });
  }

  /* ---------- Roteamento ---------- */
  async function renderRoute() {
    var view = $('#view');
    if (!view) return;
    var route = getRoute();

    if ((route === 'integrantes' || route === 'moderacao') && !isAdmin()) {
      route = 'home';
    }

    view.setAttribute('data-route', CATEGORY_SLUGS.indexOf(route) !== -1 ? route : '');

    if (route === 'integrantes' || route === 'moderacao') {
      await loadAllUsers();
    }

    if (route === 'home') {
      view.innerHTML = renderHome();
      bindHomeEvents(view);
    } else if (route === 'sobre') {
      view.innerHTML = renderSobre();
    } else if (route === 'enviar') {
      view.innerHTML = renderEnviar();
      bindEnviarEvents(view);
    } else if (route === 'integrantes') {
      view.innerHTML = renderIntegrantes();
      bindIntegrantesEvents(view);
    } else if (route === 'moderacao') {
      view.innerHTML = renderModeracao();
      bindModeracaoEvents(view);
    } else if (CAT_MAP[route]) {
      view.innerHTML = renderCategoryPage(route);
      bindCategoryEvents(view, route);
    } else {
      view.innerHTML = renderHome();
      bindHomeEvents(view);
    }

    updateChrome();
  }

  /* ---------- Autenticação ---------- */
  function showAuthScreen(tab) {
    $('#app').hidden = true;
    $('#splash').hidden = true;
    $('#auth-screen').hidden = false;
    switchAuthTab(tab || 'login');
  }

  function showAppScreen() {
    $('#auth-screen').hidden = true;
    $('#splash').hidden = true;
    $('#app').hidden = false;
    updateChrome();
    renderRoute();
  }

  function switchAuthTab(tab) {
    var isLogin = tab !== 'signup';
    $$('.tab').forEach(function (t) {
      var active = t.getAttribute('data-tab') === (isLogin ? 'login' : 'signup');
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    $('#login-form').hidden = !isLogin;
    $('#signup-form').hidden = isLogin;
    $('#login-error').hidden = true;
    $('#signup-error').hidden = true;
  }

  function bindGlobalEvents() {
    window.addEventListener('hashchange', function () {
      setNav(false);
      renderRoute();
    });

    window.addEventListener('scroll', updateScrollProgress, { passive: true });
    window.addEventListener('resize', updateScrollProgress, { passive: true });

    var fabTop = $('#fab-top');
    if (fabTop) {
      fabTop.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    $('#theme-toggle').addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme');
      applyTheme(cur === 'dark' ? 'light' : 'dark');
    });

    $('#menu-toggle').addEventListener('click', function () {
      var isOpen = $('#main-nav').classList.contains('open');
      setNav(!isOpen);
    });

    document.addEventListener('click', function (e) {
      var nav = $('#main-nav');
      var toggle = $('#menu-toggle');
      if (nav && nav.classList.contains('open') && !nav.contains(e.target) && toggle && !toggle.contains(e.target)) {
        setNav(false);
      }
    });

    $('#global-search').addEventListener('input', function (e) {
      state.globalQuery = e.target.value;
      var route = getRoute();
      if (CAT_MAP[route]) {
        var catSearch = $('#cat-search');
        if (catSearch) {
          catSearch.value = state.globalQuery;
          catSearch.dispatchEvent(new Event('input'));
        }
      } else if (route === 'home') {
        var filtered = filterMaterials(state.materials, { category: state.homeCategory || 'all', query: state.globalQuery, sort: 'newest' });
        var grid = $('#home-grid');
        var count = $('#home-count');
        if (count) count.textContent = filtered.length + (filtered.length === 1 ? ' material' : ' materiais');
        if (grid) {
          grid.innerHTML = renderGrid(filtered);
          bindGridEvents(grid);
        }
      }
    });

    $('#auth-btn').addEventListener('click', function () {
      showAuthScreen('login');
    });

    $('#back-to-blog').addEventListener('click', function (e) {
      e.preventDefault();
      showAppScreen();
      setRoute('home');
    });

    $$('.tab').forEach(function (t) {
      t.addEventListener('click', function () {
        switchAuthTab(t.getAttribute('data-tab'));
      });
    });

    $('#login-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var email = $('#login-email').value.trim();
      var password = $('#login-password').value;
      var errEl = $('#login-error');
      var btn = $('#login-submit');
      errEl.hidden = true;

      if (!email || !password) {
        errEl.textContent = 'Informe e-mail e senha.';
        errEl.hidden = false;
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Entrando...';

      var res = await sb.auth.signInWithPassword({ email: email, password: password });
      btn.disabled = false;
      btn.textContent = 'Entrar';

      if (res.error) {
        errEl.textContent = res.error.message || 'E-mail ou senha inválidos.';
        errEl.hidden = false;
        return;
      }

      state.session = res.data.session;
      await loadProfile(state.session.user);
      await refreshAll();
      toast('Bem-vindo(a), ' + (state.profile.full_name || state.profile.email) + '!', 'success');
      showAppScreen();
    });

    $('#signup-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var fullName = $('#signup-name').value.trim();
      var email = $('#signup-email').value.trim();
      var whatsapp = $('#signup-whatsapp').value.trim();
      var password = $('#signup-password').value;
      var errEl = $('#signup-error');
      var btn = $('#signup-submit');
      errEl.hidden = true;

      if (!fullName || !email || password.length < 6) {
        errEl.textContent = 'Preencha nome, e-mail e uma senha com pelo menos 6 caracteres.';
        errEl.hidden = false;
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Enviando...';

      var res = await sb.auth.signUp({
        email: email,
        password: password,
        options: {
          data: { full_name: fullName, whatsapp: whatsapp || null }
        }
      });

      btn.disabled = false;
      btn.textContent = 'Enviar solicitação';

      if (res.error) {
        errEl.textContent = res.error.message || 'Não foi possível criar a solicitação.';
        errEl.hidden = false;
        return;
      }

      if (res.data && res.data.user) {
        await sb.from('profiles').upsert({
          id: res.data.user.id,
          email: email.toLowerCase(),
          full_name: fullName,
          whatsapp: whatsapp || null,
          role: 'user',
          approved: false
        }, { onConflict: 'id' });
      }

      toast('Solicitação enviada! Aguarde a aprovação da administração.', 'success');
      switchAuthTab('login');
      $('#login-email').value = email;
    });

    $('#logout-btn').addEventListener('click', async function () {
      await sb.auth.signOut();
      state.session = null;
      state.profile = null;
      state.profilesList = [];
      state.visitorsList = [];
      state.pendingCount = 0;
      await refreshAll();
      toast('Você saiu da conta.', 'success');
      renderRoute();
    });

    $('#visitor-modal-close').addEventListener('click', closeVisitorModal);
    $('#visitor-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var name = $('#v-name').value.trim();
      var email = $('#v-email').value.trim();
      var whatsapp = $('#v-whatsapp').value.trim();
      var errEl = $('#visitor-error');

      if (!name) {
        errEl.textContent = 'Informe seu nome completo.';
        errEl.hidden = false;
        return;
      }
      if (!email && !whatsapp) {
        errEl.textContent = 'Informe ao menos um e-mail ou WhatsApp.';
        errEl.hidden = false;
        return;
      }

      var vObj = { name: name, email: email, whatsapp: whatsapp };
      saveStoredVisitor(vObj);
      await recordVisitorIdentity(vObj);

      var cb = state.pendingVisitorAction;
      closeVisitorModal();
      if (typeof cb === 'function') cb(vObj);
    });

    $('#viewer-close-btn').addEventListener('click', closeImageViewer);
    var viewerModal = $('#image-viewer-modal');
    if (viewerModal) {
      viewerModal.addEventListener('click', function (e) {
        if (e.target === viewerModal) closeImageViewer();
      });
    }
  }

  async function init() {
    applyTheme(document.documentElement.getAttribute('data-theme') || 'dark');
    state.visitor = loadStoredVisitor();
    bindGlobalEvents();

    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      $('#splash').hidden = true;
      $('#app').hidden = false;
      $('#view').innerHTML = '<div class="empty"><h3>Falha ao iniciar o cliente</h3><p>Verifique a conexão com a internet e recarregue a página.</p></div>';
      return;
    }

    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    var sessionRes = await sb.auth.getSession();
    state.session = sessionRes.data && sessionRes.data.session ? sessionRes.data.session : null;

    if (state.session && state.session.user) {
      await loadProfile(state.session.user);
    }

    await refreshAll();
    showAppScreen();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
