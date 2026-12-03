(function () {
  'use strict';

  var API_URL = (window.GMA_API_URL || '').trim();

  var App = {
    state: {
      token: localStorage.getItem('gma_token') || '',
      user: null,
      currentView: 'dashboard',
      currentModule: 'umkm',
      beneficiaries: { umkm: [], living_cost: [] },
      filtered: [],
      photoBase64: '',
      settings: [],
      users: []
    },

    modules: {
      umkm: { key: 'umkm', title: 'Data UMKM', subtitle: 'Pendataan penerima bantuan UMKM', listAction: 'umkm_list', createAction: 'umkm_create', updateAction: 'umkm_update', deleteAction: 'umkm_delete' },
      living_cost: { key: 'living_cost', title: 'Living Cost', subtitle: 'Pendataan penerima bantuan Living Cost', listAction: 'lc_list', createAction: 'lc_create', updateAction: 'lc_update', deleteAction: 'lc_delete' }
    },

    init: function () {
      this.initTheme();
      this.bindGlobalEvents();
      var page = this.currentPage();
      if (page === 'auth') {
        if (this.state.token) {
          if (this.validateSession) this.validateSession();
          else location.href = 'dashboard.html';
        } else {
          this.showAuth();
        }
        return;
      }
      if (!this.state.token) { this.showAuth(); return; }
      // Optimistic render: tampilkan shell dari cache agar sidebar/menu tidak menunggu API
      var cachedUser = null;
      try { cachedUser = JSON.parse(localStorage.getItem('gma_user') || 'null'); } catch (e) {}
      if (cachedUser) {
        this.state.user = cachedUser;
        this.renderCurrentPage(page);
        if (this.validateSession) this.validateSession({ silent: true }); // revalidate di background
      } else {
        if (this.validateSession) this.validateSession();
        else this.renderCurrentPage(page);
      }
    },

    // ── Utilities ─────────────────────────────────────────────
    qs: function (sel, root) { return (root || document).querySelector(sel); },
    qsa: function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); },
    byId: function (id) { return document.getElementById(id); },

    escapeHTML: function (str) {
      if (str === null || str === undefined) return '';
      return String(str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },

    toast: function (message, type) {
      var container = this.byId('toastContainer');
      if (!container) { console.warn('[toast]', type || 'info', message); return; }
      var el = document.createElement('div');
      el.className = 'toast ' + (type || '');
      el.textContent = message;
      container.appendChild(el);
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3500);
    },

    showLoading: function (text) {
      var t = this.byId('loadingText'); if (t) t.textContent = text || 'Memproses...';
      var o = this.byId('loadingOverlay'); if (o) o.classList.remove('hidden');
    },
    hideLoading: function () { var o = this.byId('loadingOverlay'); if (o) o.classList.add('hidden'); },

    setApiUrl: function (url) {
      API_URL = String(url || '').trim();
      localStorage.setItem('gma_api_url', API_URL);
    },

    api: function (action, payload, loadingText) {
      var self = this;
      if (loadingText) self.showLoading(loadingText);
      var url = (window.GMA_API_URL || API_URL || '').trim();
      if (!url || url === 'PASTE_WEB_APP_URL_HERE') {
        if (loadingText) self.hideLoading();
        return Promise.reject(new Error('API_URL belum dikonfigurasi. Isi frontend/config.js dengan URL Web App GAS (/exec).'));
      }
      return fetch(url, {
        method: 'POST',
        // text/plain menghindari CORS preflight; body tetap JSON string
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: action, token: self.state.token, payload: payload || {} })
      }).then(function (r) {
        return r.text().then(function (text) {
          try { return JSON.parse(text); }
          catch (e) { throw new Error('Respons API bukan JSON valid. Pastikan backend GAS sudah deploy versi Code.gs API terbaru.'); }
        });
      }).then(function (res) {
        if (loadingText) self.hideLoading();
        return res;
      }).catch(function (err) {
        if (loadingText) self.hideLoading();
        throw err;
      });
    },


    // ── Theme ─────────────────────────────────────────────────
    initTheme: function () {
      var saved = localStorage.getItem('gma_theme') || 'light';
      document.documentElement.setAttribute('data-theme', saved);
      this.updateThemeIcon(saved);
    },
    toggleTheme: function () {
      var current = document.documentElement.getAttribute('data-theme') || 'light';
      var next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('gma_theme', next);
      this.updateThemeIcon(next);
    },
    updateThemeIcon: function (theme) {
      var icon = this.byId('themeIcon');
      if (icon) icon.className = 'ph ' + (theme === 'dark' ? 'ph-sun' : 'ph-moon');
    },


    // ── Navigation / Views ────────────────────────────────────
    pageFile: function (viewName) {
      var map = { auth: 'login.html', dashboard: 'dashboard.html', umkm: 'umkm.html', living_cost: 'living-cost.html', settings: 'settings.html', users: 'users.html', profile: 'profile.html' };
      return map[viewName] || '';
    },

    currentPage: function () {
      var byAttr = document.body && document.body.getAttribute('data-page');
      if (byAttr) return byAttr;
      var file = (location.pathname.split('/').pop() || '').toLowerCase();
      var byFile = { 'login.html':'auth', 'dashboard.html':'dashboard', 'umkm.html':'umkm', 'living-cost.html':'living_cost', 'settings.html':'settings', 'users.html':'users', 'profile.html':'profile' };
      return byFile[file] || '';
    },

    setPageMeta: function (title, subtitle) {
      var t = this.byId('pageTitle'); if (t) t.textContent = title;
      var s = this.byId('pageSubtitle'); if (s) s.textContent = subtitle || '';
    },

    showView: function (viewName) {
      this.qsa('.view').forEach(function (v) { v.classList.add('hidden'); });
      var el = this.byId('view-' + viewName);
      if (el) el.classList.remove('hidden');
      this.qsa('.nav-link').forEach(function (n) {
        n.classList.toggle('active', n.getAttribute('data-view') === viewName);
      });
      this.state.currentView = viewName;
      var sb = this.byId('sidebar'); if (sb) sb.classList.remove('open');
      this.syncSidebarBackdrop();
      if (this.updateMobileNav) this.updateMobileNav();
    },

    navigate: function (viewName) {
      if (!this.state.token || !this.state.user) { this.showAuth(); return; }
      if ((viewName === 'settings' || viewName === 'users') && this.state.user && this.state.user.role !== 'admin') {
        this.toast('Akses khusus admin.', 'error');
        return;
      }
      var target = this.pageFile(viewName);
      if (!target) { console.warn('[navigate] unknown view', viewName); return; }
      var current = (location.pathname.split('/').pop() || 'index.html');
      if (current !== target) { location.href = target; return; }
      this.renderCurrentPage(viewName);
    },

    renderCurrentPage: function (viewName) {
      viewName = viewName || this.currentPage();
      var allowed = ['dashboard','umkm','living_cost','settings','users','profile'];
      if (allowed.indexOf(viewName) === -1) {
        console.warn('[renderCurrentPage] unknown page', viewName, 'path=', location.pathname);
        return;
      }
      if ((viewName === 'settings' || viewName === 'users') && this.state.user && this.state.user.role !== 'admin') {
        this.toast('Akses khusus admin.', 'error');
        location.href = 'dashboard.html';
        return;
      }
      this.showView(viewName);
      this.qsa('.nav-link').forEach(function (n) { n.classList.toggle('active', n.getAttribute('data-view') === viewName); });
      var sb = this.byId('sidebar'); if (sb) sb.classList.remove('hidden');
      var mt = this.byId('menuToggle'); if (mt) mt.classList.remove('hidden');
      var tu = this.byId('topbarUser'); if (tu) tu.classList.remove('hidden');
      var lo = this.byId('logoutBtn'); if (lo) lo.classList.remove('hidden');
      if (this.updateUserUI) this.updateUserUI();
      if (viewName === 'dashboard') {
        this.setPageMeta('Dashboard', 'Ringkasan pendataan dan verifikasi bantuan');
        if (this.loadDashboard) this.loadDashboard();
      } else if (viewName === 'umkm' || viewName === 'living_cost') {
        this.state.currentModule = viewName;
        var mod = this.modules[viewName];
        this.setPageMeta(mod.title, mod.subtitle);
        if (this.mountBeneficiarySections) this.mountBeneficiarySections();
        if (this.renderBeneficiaryShell) this.renderBeneficiaryShell(viewName);
        if (this.loadBeneficiaries) this.loadBeneficiaries(viewName);
      } else if (viewName === 'settings') {
        this.setPageMeta('Pengaturan', 'Konfigurasi App_Settings Database Master');
        if (this.refreshSettings) this.refreshSettings();
      } else if (viewName === 'users') {
        this.setPageMeta('Manajemen User', 'Kelola status dan role pengguna');
        if (this.refreshUsers) this.refreshUsers();
      } else if (viewName === 'profile') {
        this.setPageMeta('Profil Saya', 'Kelola data akun Anda');
        if (this.loadMyProfile) this.loadMyProfile();
      }
    },

    syncSidebarBackdrop: function () {
      var sb = this.byId('sidebar');
      var bd = this.byId('sidebarBackdrop');
      if (!bd) return;
      var open = sb && sb.classList.contains('open');
      bd.classList.toggle('visible', !!open);
      document.body.classList.toggle('sidebar-open', !!open);
    },

    toggleSidebar: function () {
      this.byId('sidebar').classList.toggle('open');
      this.syncSidebarBackdrop();
    },

    ensureMobileNav: function () {
      if (this.byId('mobileBottomNav')) return;
      var nav = document.createElement('nav');
      nav.id = 'mobileBottomNav';
      nav.className = 'mobile-bottom-nav';
      nav.setAttribute('aria-label', 'Navigasi utama');
      nav.innerHTML =
        '<div class="bottom-nav-inner">' +
          '<button class="bottom-nav-link" data-view="dashboard" onclick="App.navigate(\'dashboard\')"><i class="ph ph-squares-four"></i><span>Dashboard</span></button>' +
          '<button class="bottom-nav-link" data-view="umkm" onclick="App.navigate(\'umkm\')"><i class="ph ph-storefront"></i><span>UMKM</span></button>' +
          '<button class="bottom-nav-link" data-view="living_cost" onclick="App.navigate(\'living_cost\')"><i class="ph ph-house"></i><span>Living</span></button>' +
          '<button class="bottom-nav-link admin-only" data-view="users" onclick="App.navigate(\'users\')"><i class="ph ph-users"></i><span>User</span></button>' +
          '<button class="bottom-nav-link" data-view="profile" onclick="App.navigate(\'profile\')"><i class="ph ph-user-circle"></i><span>Profil</span></button>' +
        '</div>';
      document.body.appendChild(nav);
    },

    updateMobileNav: function () {
      var nav = this.byId('mobileBottomNav');
      if (!nav) return;
      var isAuth = this.currentPage() === 'auth' || !this.state.token || !this.state.user;
      nav.style.display = isAuth ? 'none' : '';
      var view = this.state.currentView || this.currentPage();
      this.qsa('.bottom-nav-link', nav).forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-view') === view);
      });
      var isAdmin = this.state.user && this.state.user.role === 'admin';
      this.qsa('.bottom-nav-link.admin-only', nav).forEach(function (el) {
        el.style.display = isAdmin ? '' : 'none';
      });
    },

    bindGlobalEvents: function () {
      var self = this;
      self.ensureMobileNav();
      var backdrop = this.byId('sidebarBackdrop');
      if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.id = 'sidebarBackdrop';
        backdrop.className = 'sidebar-backdrop';
        document.body.appendChild(backdrop);
      }
      backdrop.addEventListener('click', function () {
        var sidebar = self.byId('sidebar');
        if (sidebar) sidebar.classList.remove('open');
        self.syncSidebarBackdrop();
      });
      document.addEventListener('click', function (e) {
        var sidebar = self.byId('sidebar');
        var toggle = self.byId('menuToggle');
        if (window.innerWidth <= 768 && sidebar && sidebar.classList.contains('open')) {
          if (!sidebar.contains(e.target) && !(toggle && toggle.contains(e.target))) {
            sidebar.classList.remove('open');
            self.syncSidebarBackdrop();
          }
        }
      });
      window.addEventListener('resize', function () {
        if (window.innerWidth > 768) {
          var sidebar = self.byId('sidebar');
          if (sidebar) sidebar.classList.remove('open');
          self.syncSidebarBackdrop();
        }
      });
      self.updateMobileNav();
    },

    // ── Shared helpers ────────────────────────────────────────
    closeModal: function () {
      var pendingConfirm = this._pendingConfirmResolve;
      this._pendingConfirmResolve = null;
      var overlay = this.byId('modalOverlay');
      if (overlay) {
        overlay.classList.add('hidden');
        var modal = overlay.querySelector('.modal');
        if (modal) modal.classList.remove('modal-sm');
      }
      var body = this.byId('modalBody');
      if (body) body.innerHTML = '';
      this.state.photoBase64 = '';
      if (pendingConfirm) pendingConfirm(false);
    },

    closeModalOnOverlay: function (e) {
      if (e.target && e.target.id === 'modalOverlay') this.closeModal();
    },

    openDatabaseLinks: function () {
      var overlay = this.byId('modalOverlay');
      var title = this.byId('modalTitle');
      var body = this.byId('modalBody');
      if (!overlay || !title || !body) return;
      var modal = overlay.querySelector('.modal');
      if (modal) modal.classList.add('modal-sm');
      title.textContent = 'Database Spreadsheet';
      body.innerHTML =
        '<div class="db-links">' +
          '<a class="db-link-card" href="https://docs.google.com/spreadsheets/d/1vTOAQRzLMz5KwLP9zWQLz1QJa0yJTfJsg4WYukJKhVE/edit?usp=sharing" target="_blank" rel="noopener noreferrer">' +
            '<div class="db-link-icon"><i class="ph ph-storefront"></i></div>' +
            '<div class="db-link-info"><strong>Database UMKM</strong><span>Buka spreadsheet Data UMKM</span></div>' +
            '<i class="ph ph-arrow-square-out db-link-arrow"></i>' +
          '</a>' +
          '<a class="db-link-card" href="https://docs.google.com/spreadsheets/d/1lDuMblvfHoTxTP4uOfuCprOVZwpe7U0RAKa3fki6pcw/edit?usp=sharing" target="_blank" rel="noopener noreferrer">' +
            '<div class="db-link-icon"><i class="ph ph-house"></i></div>' +
            '<div class="db-link-info"><strong>Database Living Cost</strong><span>Buka spreadsheet Data Living Cost</span></div>' +
            '<i class="ph ph-arrow-square-out db-link-arrow"></i>' +
          '</a>' +
        '</div>';
      overlay.classList.remove('hidden');
    },

    confirmDialog: function (opts) {
      var self = this;
      opts = opts || {};
      var title = opts.title || 'Konfirmasi';
      var message = opts.message || 'Lanjutkan tindakan ini?';
      var confirmText = opts.confirmText || 'Hapus';
      var cancelText = opts.cancelText || 'Batal';
      var danger = opts.danger !== false;
      var overlay = this.byId('modalOverlay');
      var titleEl = this.byId('modalTitle');
      var bodyEl = this.byId('modalBody');
      if (!overlay || !titleEl || !bodyEl) return Promise.resolve(false);
      var modal = overlay.querySelector('.modal');
      if (modal) modal.classList.add('modal-sm');
      titleEl.textContent = title;
      bodyEl.innerHTML =
        '<div class="confirm-dialog">' +
          '<div class="confirm-main">' +
            '<div class="confirm-icon"><i class="ph ph-warning-circle"></i></div>' +
            '<div class="confirm-message">' + message + '</div>' +
          '</div>' +
          '<div class="confirm-actions">' +
            '<button type="button" class="btn btn-ghost" id="confirmCancelBtn">' + this.escapeHTML(cancelText) + '</button>' +
            '<button type="button" class="btn ' + (danger ? 'btn-danger-solid' : 'btn-primary') + '" id="confirmOkBtn">' +
              '<i class="ph ' + (danger ? 'ph-trash' : 'ph-check') + '"></i><span>' + this.escapeHTML(confirmText) + '</span>' +
            '</button>' +
          '</div>' +
        '</div>';
      overlay.classList.remove('hidden');
      return new Promise(function (resolve) {
        var settled = false;
        function finish(val) {
          if (settled) return;
          settled = true;
          self._pendingConfirmResolve = null;
          resolve(val);
          self.closeModal();
        }
        self._pendingConfirmResolve = function () { finish(false); };
        var okBtn = self.byId('confirmOkBtn');
        var cancelBtn = self.byId('confirmCancelBtn');
        if (cancelBtn) cancelBtn.addEventListener('click', function () { finish(false); });
        if (okBtn) okBtn.addEventListener('click', function () { finish(true); });
      });
    },

    badgeLayak: function (status) {
      var s = String(status || '');
      if (s === 'Layak') return '<span class="badge green">Layak</span>';
      if (s === 'Tidak Layak') return '<span class="badge red">Tidak Layak</span>';
      return '<span class="badge amber">Perlu Verifikasi</span>';
    },

    fmtDate: function (iso) {
      if (!iso) return '-';
      try {
        var s = String(iso);
        var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
        var d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(s);
        if (isNaN(d.getTime())) return s.slice(0, 10);
        return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
      } catch (e) { return String(iso).slice(0, 10); }
    },

    fmtDateTime: function (iso) {
      if (!iso) return '-';
      try {
        var s = String(iso);
        var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
        var d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(s);
        if (isNaN(d.getTime())) return s.slice(0, 10);
        return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
      } catch (e) { return String(iso).slice(0, 10); }
    }
  };

  window.App = App;
})();
