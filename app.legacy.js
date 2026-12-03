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
      this.mountBeneficiarySections();
      if (this.state.token) {
        this.validateSession();
      } else {
        this.showAuth();
      }
    },

    // ── Utilities ────────────────────────────────────────────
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
      var el = document.createElement('div');
      el.className = 'toast ' + (type || '');
      el.textContent = message;
      container.appendChild(el);
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3500);
    },

    showLoading: function (text) {
      this.byId('loadingText').textContent = text || 'Memproses...';
      this.byId('loadingOverlay').classList.remove('hidden');
    },
    hideLoading: function () { this.byId('loadingOverlay').classList.add('hidden'); },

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

    // ── Theme ────────────────────────────────────────────────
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
      if (icon) icon.textContent = theme === 'dark' ? 'light_mode' : 'dark_mode';
    },

    // ── Auth / Session ───────────────────────────────────────
    showAuth: function () {
      this.state.user = null;
      this.state.token = '';
      localStorage.removeItem('gma_token');
      this.byId('sidebar').classList.add('hidden');
      this.byId('menuToggle').classList.add('hidden');
      this.byId('topbarUser').classList.add('hidden');
      this.showView('auth');
      this.setPageMeta('Masuk', 'Sistem Pendataan & Verifikasi Bantuan');
    },

    switchAuthTab: function (tab) {
      var loginForm = this.byId('loginForm');
      var regForm = this.byId('registerForm');
      var t1 = this.byId('tabLoginBtn');
      var t2 = this.byId('tabRegisterBtn');
      var isLogin = tab === 'login';
      loginForm.classList.toggle('hidden', !isLogin);
      regForm.classList.toggle('hidden', isLogin);
      t1.classList.toggle('active', isLogin);
      t2.classList.toggle('active', !isLogin);
    },

    togglePassword: function (inputId, btn) {
      var input = this.byId(inputId);
      var icon = btn.querySelector('.material-icons-round');
      if (input.type === 'password') { input.type = 'text'; icon.textContent = 'visibility_off'; }
      else { input.type = 'password'; icon.textContent = 'visibility'; }
    },

    handleLogin: function (e) {
      e.preventDefault();
      var self = this;
      var payload = {
        username: this.byId('loginUsername').value.trim(),
        password: this.byId('loginPassword').value
      };
      if (!payload.username || !payload.password) { this.toast('Username dan password wajib diisi.', 'error'); return; }
      var btn = this.byId('loginBtn'); btn.disabled = true;
      this.api('login', payload, 'Masuk...').then(function (res) {
        btn.disabled = false;
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.state.token = res.data.token;
        self.state.user = res.data.user;
        localStorage.setItem('gma_token', self.state.token);
        self.toast('Login berhasil.', 'success');
        self.enterApp();
      }).catch(function (err) { btn.disabled = false; self.toast(err.message, 'error'); });
    },

    handleRegister: function (e) {
      e.preventDefault();
      var self = this;
      var payload = {
        nama_lengkap: this.byId('regNama').value.trim(),
        username: this.byId('regUsername').value.trim().toLowerCase(),
        email: this.byId('regEmail').value.trim().toLowerCase(),
        password: this.byId('regPassword').value
      };
      var btn = this.byId('registerBtn'); btn.disabled = true;
      this.api('register', payload, 'Mendaftarkan akun...').then(function (res) {
        btn.disabled = false;
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.toast(res.message, 'success');
        self.switchAuthTab('login');
        self.byId('loginUsername').value = payload.username;
        self.byId('registerForm').reset();
      }).catch(function (err) { btn.disabled = false; self.toast(err.message, 'error'); });
    },

    validateSession: function () {
      var self = this;
      this.showLoading('Memvalidasi sesi...');
      this.api('validate_session', {}, null).then(function (res) {
        self.hideLoading();
        if (!res.status) { self.toast(res.message, 'warning'); self.showAuth(); return; }
        self.state.user = res.data.user;
        self.enterApp();
      }).catch(function (err) { self.hideLoading(); self.toast(err.message, 'error'); self.showAuth(); });
    },

    logout: function () {
      var self = this;
      var token = this.state.token;
      this.showLoading('Keluar...');
      this.api('logout', {}, null).finally(function () {
        self.hideLoading();
        self.showAuth();
        self.toast('Anda telah keluar.', 'success');
      });
    },

    enterApp: function () {
      this.byId('sidebar').classList.remove('hidden');
      this.byId('menuToggle').classList.remove('hidden');
      this.byId('topbarUser').classList.remove('hidden');
      this.updateUserUI();
      this.navigate('dashboard');
    },

    updateUserUI: function () {
      var user = this.state.user || {};
      var initials = (user.nama_lengkap || user.username || 'U').trim().charAt(0).toUpperCase();
      this.byId('sidebarAvatar').textContent = initials;
      this.byId('sidebarUserName').textContent = user.nama_lengkap || user.username || '-';
      this.byId('sidebarUserRole').textContent = user.role || '-';
      this.byId('topbarUserName').textContent = user.username || '-';
      this.byId('topbarRoleBadge').textContent = user.role || '-';
      var isAdmin = user.role === 'admin';
      this.qsa('.admin-only').forEach(function (el) { el.style.display = isAdmin ? '' : 'none'; });
    },

    // ── Navigation / Views ───────────────────────────────────
    setPageMeta: function (title, subtitle) {
      this.byId('pageTitle').textContent = title;
      this.byId('pageSubtitle').textContent = subtitle || '';
    },

    showView: function (viewName) {
      this.qsa('.view').forEach(function (v) { v.classList.add('hidden'); });
      var el = this.byId('view-' + viewName);
      if (el) el.classList.remove('hidden');
      this.qsa('.nav-link').forEach(function (n) {
        n.classList.toggle('active', n.getAttribute('data-view') === viewName);
      });
      this.state.currentView = viewName;
      // close sidebar on mobile
      this.byId('sidebar').classList.remove('open');
    },

    navigate: function (viewName) {
      if (!this.state.token || !this.state.user) { this.showAuth(); return; }
      if ((viewName === 'settings' || viewName === 'users') && this.state.user.role !== 'admin') {
        this.toast('Akses khusus admin.', 'error');
        return;
      }

      if (viewName === 'dashboard') {
        this.setPageMeta('Dashboard', 'Ringkasan pendataan dan verifikasi bantuan');
        this.showView('dashboard');
        this.loadDashboard();
        return;
      }
      if (viewName === 'umkm' || viewName === 'living_cost') {
        this.state.currentModule = viewName;
        var mod = this.modules[viewName];
        this.setPageMeta(mod.title, mod.subtitle);
        this.showView(viewName);
        this.renderBeneficiaryShell(viewName);
        this.loadBeneficiaries(viewName);
        return;
      }
      if (viewName === 'settings') {
        this.setPageMeta('Pengaturan', 'Konfigurasi App_Settings Database Master');
        this.showView('settings');
        this.refreshSettings();
        return;
      }
      if (viewName === 'users') {
        this.setPageMeta('Manajemen User', 'Kelola status dan role pengguna');
        this.showView('users');
        this.refreshUsers();
        return;
      }
    },

    toggleSidebar: function () {
      this.byId('sidebar').classList.toggle('open');
    },

    bindGlobalEvents: function () {
      var self = this;
      document.addEventListener('click', function (e) {
        var sidebar = self.byId('sidebar');
        var toggle = self.byId('menuToggle');
        if (window.innerWidth <= 768 && sidebar.classList.contains('open')) {
          if (!sidebar.contains(e.target) && !toggle.contains(e.target)) {
            sidebar.classList.remove('open');
          }
        }
      });
    },

    // ── Dashboard ────────────────────────────────────────────
    loadDashboard: function () {
      var self = this;
      this.api('dashboard_summary', {}, 'Memuat dashboard...').then(function (res) {
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.renderDashboard(res.data || {});
      }).catch(function (err) { self.toast(err.message, 'error'); });
    },

    renderDashboard: function (data) {
      var umkm = data.umkm || {};
      var lc = data.living_cost || {};
      var users = data.users || {};

      this.byId('statUmkmTotal').textContent = umkm.total || 0;
      this.byId('statLcTotal').textContent = lc.total || 0;
      this.byId('statLayakTotal').textContent = (Number(umkm.layak || 0) + Number(lc.layak || 0));
      this.byId('statPendingTotal').textContent = (Number(umkm.perlu_verifikasi || 0) + Number(lc.perlu_verifikasi || 0));

      this.setSummary('umkm', umkm);
      this.setSummary('lc', lc);

      this.byId('statUserTotal').textContent = users.total || 0;
      this.byId('statUserActive').textContent = users.active || 0;
      this.byId('statUserAdmin').textContent = users.admin || 0;
      this.byId('statUserSurveyor').textContent = users.surveyor || 0;
    },

    setSummary: function (prefix, stats) {
      var total = Math.max(Number(stats.total || 0), 1);
      var layak = Number(stats.layak || 0);
      var tidak = Number(stats.tidak_layak || 0);
      var pending = Number(stats.perlu_verifikasi || 0);
      this.byId(prefix + 'LayakCount').textContent = layak;
      this.byId(prefix + 'TidakLayakCount').textContent = tidak;
      this.byId(prefix + 'PendingCount').textContent = pending;
      this.byId(prefix + 'LayakBar').style.width = (layak / total * 100) + '%';
      this.byId(prefix + 'TidakLayakBar').style.width = (tidak / total * 100) + '%';
      this.byId(prefix + 'PendingBar').style.width = (pending / total * 100) + '%';
    },

    // ── Beneficiary Module (UMKM / Living Cost) ──────────────
    mountBeneficiarySections: function () {
      var tpl = this.byId('beneficiaryTemplate');
      if (!tpl) return;
      var self = this;
      function mountTo(containerId, moduleKey) {
        var mount = self.byId(containerId);
        if (!mount) return;
        mount.innerHTML = tpl.innerHTML;
        var root = mount;
        root.querySelector('.beneficiary-title').id = 'beneficiaryTitle-' + moduleKey;
        root.querySelector('.beneficiary-subtitle').id = 'beneficiarySubtitle-' + moduleKey;
        root.querySelector('.filter-search').id = 'beneficiarySearch-' + moduleKey;
        root.querySelector('.filter-layak').id = 'filterLayak-' + moduleKey;
        root.querySelector('.filter-usaha').id = 'filterUsaha-' + moduleKey;
        root.querySelector('.beneficiary-tbody').id = 'beneficiaryTableBody-' + moduleKey;
        root.querySelector('.beneficiary-cards').id = 'beneficiaryCardList-' + moduleKey;
        root.querySelector('.filter-search').addEventListener('input', function () { self.applyBeneficiaryFilters(moduleKey); });
        root.querySelector('.filter-layak').addEventListener('change', function () { self.applyBeneficiaryFilters(moduleKey); });
        root.querySelector('.filter-usaha').addEventListener('change', function () { self.applyBeneficiaryFilters(moduleKey); });
        root.querySelector('.btn-refresh').addEventListener('click', function () { self.loadBeneficiaries(moduleKey); });
        root.querySelector('.btn-add').addEventListener('click', function () { self.openBeneficiaryForm(moduleKey); });
      }
      mountTo('umkmMount', 'umkm');
      mountTo('livingCostMount', 'living_cost');
    },

    renderBeneficiaryShell: function (moduleKey) {
      var mod = this.modules[moduleKey];
      var t = this.byId('beneficiaryTitle-' + moduleKey);
      var s = this.byId('beneficiarySubtitle-' + moduleKey);
      if (t) t.textContent = mod.title;
      if (s) s.textContent = mod.subtitle + '. Cari, filter, tambah, dan kelola data.';
    },

    loadBeneficiaries: function (moduleKey) {
      var self = this;
      var mod = this.modules[moduleKey];
      this.api(mod.listAction, {}, 'Memuat data...').then(function (res) {
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.state.beneficiaries[moduleKey] = res.data || [];
        self.applyBeneficiaryFilters(moduleKey);
      }).catch(function (err) { self.toast(err.message, 'error'); });
    },

    refreshCurrentModule: function () {
      var view = this.state.currentView;
      if (view === 'umkm' || view === 'living_cost') this.loadBeneficiaries(view);
    },

    applyBeneficiaryFilters: function (moduleKey) {
      moduleKey = moduleKey || this.state.currentView;
      if (moduleKey !== 'umkm' && moduleKey !== 'living_cost') moduleKey = this.state.currentModule;
      var rows = (this.state.beneficiaries[moduleKey] || []).slice();
      var q = (this.byId('beneficiarySearch-' + moduleKey) || {}).value || '';
      var fLayak = (this.byId('filterLayak-' + moduleKey) || {}).value || '';
      var fUsaha = (this.byId('filterUsaha-' + moduleKey) || {}).value || '';
      q = q.toLowerCase().trim();

      rows = rows.filter(function (r) {
        var matchQ = !q || String(r.nama || '').toLowerCase().indexOf(q) !== -1 || String(r.alamat || '').toLowerCase().indexOf(q) !== -1;
        var matchL = !fLayak || String(r.layak_gma) === fLayak;
        var matchU = !fUsaha || String(r.punya_usaha) === fUsaha;
        return matchQ && matchL && matchU;
      });

      rows.sort(function (a, b) { return String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || '')); });
      this.renderBeneficiaryTable(moduleKey, rows);
    },

    renderBeneficiaryTable: function (moduleKey, rows) {
      var tbody = this.byId('beneficiaryTableBody-' + moduleKey);
      var cards = this.byId('beneficiaryCardList-' + moduleKey);
      var self = this;
      var isAdmin = this.state.user && this.state.user.role === 'admin';

      if (!rows.length) {
        if (tbody) tbody.innerHTML = '<tr><td colspan="8" class="empty-cell">Tidak ada data.</td></tr>';
        if (cards) cards.innerHTML = '<div class="empty-card">Tidak ada data.</div>';
        return;
      }

      if (tbody) {
        tbody.innerHTML = rows.map(function (r) {
          var fotoUrl = r.foto_url_2 || r.foto_url_1 || r.foto_url || '';
          var foto = fotoUrl ? '<img class="thumb" src="' + self.escapeHTML(fotoUrl) + '" alt="foto">' : '<div class="thumb-placeholder"><span class="material-icons-round">person</span></div>';
          var badge = self.badgeLayak(r.layak_gma);
          var canEdit = isAdmin || String(r.created_by) === String(self.state.user.username);
          var actions = '<div class="action-btns">';
          if (canEdit) actions += '<button class="icon-btn" title="Edit" onclick="App.openBeneficiaryForm(\'' + moduleKey + '\',\'' + self.escapeHTML(r.id) + '\')"><span class="material-icons-round">edit</span></button>';
          if (isAdmin) actions += '<button class="icon-btn danger" title="Hapus" onclick="App.confirmDeleteBeneficiary(\'' + moduleKey + '\',\'' + self.escapeHTML(r.id) + '\')"><span class="material-icons-round">delete</span></button>';
          if (!canEdit && !isAdmin) actions += '<span class="badge gray">View</span>';
          actions += '</div>';
          return '<tr>' +
            '<td>' + foto + '</td>' +
            '<td class="td-name"><strong>' + self.escapeHTML(r.nama) + '</strong><span>' + self.escapeHTML(r.id) + '</span></td>' +
            '<td>' + self.escapeHTML(r.alamat) + '</td>' +
            '<td>' + self.escapeHTML(String(r.usia || '-')) + '</td>' +
            '<td>' + self.escapeHTML(r.punya_usaha || '-') + '</td>' +
            '<td>' + badge + '</td>' +
            '<td>' + self.escapeHTML(self.fmtDate(r.updated_at || r.created_at)) + '</td>' +
            '<td>' + actions + '</td>' +
            '</tr>';
        }).join('');
      }

      if (cards) {
        cards.innerHTML = rows.map(function (r) {
          var fotoUrl = r.foto_url_2 || r.foto_url_1 || r.foto_url || '';
          var foto = fotoUrl ? '<img class="thumb" src="' + self.escapeHTML(fotoUrl) + '" alt="foto">' : '<div class="thumb-placeholder"><span class="material-icons-round">person</span></div>';
          var canEdit = isAdmin || String(r.created_by) === String(self.state.user.username);
          var actions = '';
          if (canEdit) actions += '<button class="btn btn-outline" onclick="App.openBeneficiaryForm(\'' + moduleKey + '\',\'' + self.escapeHTML(r.id) + '\')">Edit</button>';
          if (isAdmin) actions += '<button class="btn btn-danger" onclick="App.confirmDeleteBeneficiary(\'' + moduleKey + '\',\'' + self.escapeHTML(r.id) + '\')">Hapus</button>';
          return '<div class="data-card">' +
            '<div class="data-card-head">' + foto +
            '<div class="data-card-title"><strong>' + self.escapeHTML(r.nama) + '</strong><span>' + self.escapeHTML(r.id) + '</span></div>' +
            '</div>' +
            '<div class="data-card-meta">' +
            '<div><span>Alamat</span>' + self.escapeHTML(r.alamat) + '</div>' +
            '<div><span>Usia</span>' + self.escapeHTML(String(r.usia || '-')) + '</div>' +
            '<div><span>Punya Usaha</span>' + self.escapeHTML(r.punya_usaha || '-') + '</div>' +
            '<div><span>Status GMA</span>' + self.badgeLayak(r.layak_gma) + '</div>' +
            '</div>' +
            (actions ? '<div class="data-card-actions">' + actions + '</div>' : '') +
            '</div>';
        }).join('');
      }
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
        var d = new Date(iso);
        if (isNaN(d.getTime())) return String(iso).slice(0, 10);
        return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
      } catch (e) { return String(iso).slice(0, 10); }
    },

    // ── Beneficiary Form / CRUD ──────────────────────────────
    openBeneficiaryForm: function (moduleKey, id) {
      moduleKey = moduleKey || this.state.currentView;
      if (moduleKey !== 'umkm' && moduleKey !== 'living_cost') moduleKey = this.state.currentModule;
      var mod = this.modules[moduleKey];
      var isEdit = !!id;
      var record = null;
      if (isEdit) {
        var rows = this.state.beneficiaries[moduleKey] || [];
        for (var i = 0; i < rows.length; i++) { if (String(rows[i].id) === String(id)) { record = rows[i]; break; } }
        if (!record) { this.toast('Data tidak ditemukan.', 'error'); return; }
      }

      var tpl = this.byId('beneficiaryFormTemplate');
      this.byId('modalTitle').textContent = (isEdit ? 'Edit ' : 'Tambah ') + mod.title;
      this.byId('modalBody').innerHTML = tpl.innerHTML;
      this.byId('modalOverlay').classList.remove('hidden');
      this.state.photoBase64 = '';

      var isAdmin = this.state.user.role === 'admin';
      var layakSelect = this.byId('bf_layak_gma');
      var layakHint = this.byId('bf_layak_hint');
      if (!isAdmin) {
        layakSelect.value = 'Perlu Verifikasi';
        layakSelect.disabled = true;
        layakHint.textContent = 'Surveyor tidak dapat mengubah status kelayakan GMA.';
      } else {
        layakSelect.disabled = false;
        layakHint.textContent = 'Admin dapat menetapkan status kelayakan.';
      }

      if (record) {
        this.byId('bf_id').value = record.id || '';
        this.byId('bf_nama').value = record.nama || '';
        this.byId('bf_alamat').value = record.alamat || '';
        this.byId('bf_tanggal_lahir').value = (record.tanggal_lahir || '').slice(0, 10);
        this.byId('bf_usia').value = record.usia || '';
        this.byId('bf_punya_usaha').value = record.punya_usaha || '';
        this.byId('bf_layak_gma').value = record.layak_gma || 'Perlu Verifikasi';
        this.byId('bf_catatan_lainnya').value = record.catatan_lainnya || '';
        this.byId('bf_riwayat_bantuan').value = record.riwayat_bantuan || '';
        // Tampilkan foto slot 1 & 2
        var f1 = record.foto_url_1 || '';
        var f2 = record.foto_url_2 || '';
        if (f1) { var p1=this.byId('bf_foto_preview_1'); var ph1=this.byId('bf_foto_placeholder_1'); if(p1){p1.src=f1; p1.classList.remove('hidden');} if(ph1){ph1.classList.add('hidden');} }
        if (f2) { var p2=this.byId('bf_foto_preview_2'); var ph2=this.byId('bf_foto_placeholder_2'); if(p2){p2.src=f2; p2.classList.remove('hidden');} if(ph2){ph2.classList.add('hidden');} }
        this.byId('bf_update_log').textContent = record.update_log || '-';
        if (!isAdmin) layakSelect.disabled = true; // tetap kunci untuk surveyor
        if (isAdmin) layakSelect.disabled = false;
      }
    },

    closeModal: function () {
      this.byId('modalOverlay').classList.add('hidden');
      this.byId('modalBody').innerHTML = '';
      this.state.photoBase64 = '';
    },

    closeModalOnOverlay: function (e) {
      if (e.target && e.target.id === 'modalOverlay') this.closeModal();
    },

    updateAgeFromBirthdate: function () {
      var val = this.byId('bf_tanggal_lahir').value;
      if (!val) { this.byId('bf_usia').value = ''; return; }
      var dob = new Date(val + 'T00:00:00');
      var today = new Date();
      var age = today.getFullYear() - dob.getFullYear();
      var m = today.getMonth() - dob.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
      this.byId('bf_usia').value = age >= 0 ? age : 0;
    },

    handlePhotoSelect: function (e) {
      var self = this;
      var file = e.target.files && e.target.files[0];
      if (!file) { self.state.photoBase64 = ''; return; }
      if (!file.type.match(/^image\//)) { self.toast('File harus berupa gambar.', 'error'); return; }
      self.showLoading('Memproses foto...');
      this.compressImage(file, 1024, 0.8).then(function (dataUrl) {
        self.hideLoading();
        self.state.photoBase64 = dataUrl;
        var prev = self.byId('bf_foto_preview_new');
        var phn = self.byId('bf_foto_placeholder_new');
        if (prev) { prev.src = dataUrl; prev.classList.remove('hidden'); }
        if (phn) { phn.classList.add('hidden'); }
      }).catch(function (err) {
        self.hideLoading();
        self.toast(err.message || 'Gagal memproses foto.', 'error');
      });
    },

    compressImage: function (file, maxWidth, quality) {
      return new Promise(function (resolve, reject) {
        var reader = new FileReader();
        reader.onerror = function () { reject(new Error('Gagal membaca file.')); };
        reader.onload = function (ev) {
          var img = new Image();
          img.onerror = function () { reject(new Error('Gagal memuat gambar.')); };
          img.onload = function () {
            var w = img.width, h = img.height;
            if (w > maxWidth) { h = Math.round(h * (maxWidth / w)); w = maxWidth; }
            var canvas = document.createElement('canvas');
            canvas.width = w; canvas.height = h;
            var ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            var dataUrl = canvas.toDataURL('image/jpeg', quality);
            resolve(dataUrl);
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      });
    },

    handleBeneficiarySubmit: function (e) {
      e.preventDefault();
      var self = this;
      var moduleKey = this.state.currentView;
      if (moduleKey !== 'umkm' && moduleKey !== 'living_cost') moduleKey = this.state.currentModule;
      var mod = this.modules[moduleKey];

      var id = this.byId('bf_id').value.trim();
      var payload = {
        id: id,
        nama: this.byId('bf_nama').value.trim(),
        alamat: this.byId('bf_alamat').value.trim(),
        tanggal_lahir: this.byId('bf_tanggal_lahir').value,
        punya_usaha: this.byId('bf_punya_usaha').value,
        catatan_lainnya: this.byId('bf_catatan_lainnya').value.trim(),
        riwayat_bantuan: this.byId('bf_riwayat_bantuan').value.trim(),
        layak_gma: this.byId('bf_layak_gma').value
      };

      if (this.state.photoBase64) payload.foto_base64 = this.state.photoBase64;

      var isEdit = !!id;
      var action = isEdit ? mod.updateAction : mod.createAction;
      var btn = this.byId('bf_submitBtn');
      btn.disabled = true;
      this.api(action, payload, isEdit ? 'Memperbarui data...' : 'Menyimpan data...').then(function (res) {
        btn.disabled = false;
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.toast(res.message, 'success');
        self.closeModal();
        self.loadBeneficiaries(moduleKey);
        if (self.state.currentView === 'dashboard') self.loadDashboard();
      }).catch(function (err) { btn.disabled = false; self.toast(err.message, 'error'); });
    },

    confirmDeleteBeneficiary: function (moduleKey, id) {
      var self = this;
      if (!confirm('Hapus data ini? Foto terkait di Drive juga akan dipindahkan ke sampah.')) return;
      var mod = this.modules[moduleKey];
      this.api(mod.deleteAction, { id: id }, 'Menghapus data...').then(function (res) {
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.toast(res.message, 'success');
        self.loadBeneficiaries(moduleKey);
      }).catch(function (err) { self.toast(err.message, 'error'); });
    },

    // ── Settings (Admin) ─────────────────────────────────────
    refreshSettings: function () {
      var self = this;
      this.api('get_settings', {}, 'Memuat settings...').then(function (res) {
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.state.settings = res.data || [];
        self.renderSettings();
      }).catch(function (err) { self.toast(err.message, 'error'); });
    },

    renderSettings: function () {
      var self = this;
      var tbody = this.byId('settingsTableBody');
      var rows = this.state.settings || [];
      if (!rows.length) { tbody.innerHTML = '<tr><td colspan="6" class="empty-cell">Belum ada setting.</td></tr>'; return; }
      tbody.innerHTML = rows.map(function (s) {
        return '<tr>' +
          '<td><strong>' + self.escapeHTML(s.setting_key) + '</strong></td>' +
          '<td>' + self.escapeHTML(String(s.setting_value || '')) + '</td>' +
          '<td>' + self.escapeHTML(s.category || '-') + '</td>' +
          '<td>' + self.escapeHTML(s.description || '-') + '</td>' +
          '<td>' + self.escapeHTML(self.fmtDate(s.updated_at)) + '</td>' +
          '<td><button class="btn btn-outline" style="padding:6px 10px;font-size:.8rem" onclick="App.openSettingModal(\'' + self.escapeHTML(s.setting_key) + '\')">Edit</button></td>' +
          '</tr>';
      }).join('');
    },

    openSettingModal: function (key) {
      var setting = null;
      for (var i = 0; i < this.state.settings.length; i++) {
        if (this.state.settings[i].setting_key === key) { setting = this.state.settings[i]; break; }
      }
      if (!setting) return;
      this.byId('modalTitle').textContent = 'Edit Setting';
      this.byId('modalBody').innerHTML =
        '<form onsubmit="App.saveSetting(event)" class="form-grid">' +
        '<div class="form-group col-2"><label>Key</label><input type="text" id="set_key" value="' + this.escapeHTML(setting.setting_key) + '" readonly></div>' +
        '<div class="form-group col-2"><label>Value</label><textarea id="set_value" rows="3">' + this.escapeHTML(String(setting.setting_value || '')) + '</textarea></div>' +
        '<div class="form-group"><label>Category</label><input type="text" id="set_category" value="' + this.escapeHTML(setting.category || '') + '"></div>' +
        '<div class="form-group"><label>Updated By</label><input type="text" value="' + this.escapeHTML(this.state.user.username || '') + '" readonly></div>' +
        '<div class="form-group col-2"><label>Description</label><textarea id="set_desc" rows="2">' + this.escapeHTML(setting.description || '') + '</textarea></div>' +
        '<div class="form-actions col-2"><button type="button" class="btn btn-ghost" onclick="App.closeModal()">Batal</button><button type="submit" class="btn btn-primary" id="setSaveBtn">Simpan</button></div>' +
        '</form>';
      this.byId('modalOverlay').classList.remove('hidden');
    },

    saveSetting: function (e) {
      e.preventDefault();
      var self = this;
      var payload = {
        setting_key: this.byId('set_key').value,
        setting_value: this.byId('set_value').value,
        category: this.byId('set_category').value,
        description: this.byId('set_desc').value
      };
      var btn = this.byId('setSaveBtn'); btn.disabled = true;
      this.api('save_setting', payload, 'Menyimpan setting...').then(function (res) {
        btn.disabled = false;
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.toast(res.message, 'success');
        self.closeModal();
        self.refreshSettings();
      }).catch(function (err) { btn.disabled = false; self.toast(err.message, 'error'); });
    },

    // ── Users (Admin) ────────────────────────────────────────
    refreshUsers: function () {
      var self = this;
      this.api('get_users', {}, 'Memuat user...').then(function (res) {
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.state.users = res.data || [];
        self.renderUsers();
      }).catch(function (err) { self.toast(err.message, 'error'); });
    },

    renderUsers: function () {
      var self = this;
      var tbody = this.byId('usersTableBody');
      var rows = this.state.users || [];
      if (!rows.length) { tbody.innerHTML = '<tr><td colspan="7" class="empty-cell">Belum ada user.</td></tr>'; return; }
      tbody.innerHTML = rows.map(function (u) {
        var roleBadge = '<span class="badge ' + (u.role === 'admin' ? 'green' : 'gray') + '">' + self.escapeHTML(u.role) + '</span>';
        var statusBadge = '<span class="badge ' + (u.status === 'active' ? 'green' : 'red') + '">' + self.escapeHTML(u.status) + '</span>';
        var isSelf = String(u.user_id) === String(self.state.user.user_id);
        var toggleStatus = u.status === 'active' ? 'inactive' : 'active';
        var toggleRole = u.role === 'admin' ? 'surveyor' : 'admin';
        var actions = '<div class="action-btns">';
        actions += '<button class="icon-btn" title="Ubah Role" onclick="App.updateUserField(\'' + self.escapeHTML(u.user_id) + '\',\'role\',\'' + toggleRole + '\')"><span class="material-icons-round">swap_horiz</span></button>';
        if (!isSelf) actions += '<button class="icon-btn danger" title="Ubah Status" onclick="App.updateUserField(\'' + self.escapeHTML(u.user_id) + '\',\'status\',\'' + toggleStatus + '\')"><span class="material-icons-round">' + (u.status === 'active' ? 'person_off' : 'person') + '</span></button>';
        actions += '</div>';
        return '<tr>' +
          '<td class="td-name"><strong>' + self.escapeHTML(u.nama_lengkap) + '</strong><span>' + self.escapeHTML(u.user_id) + '</span></td>' +
          '<td>' + self.escapeHTML(u.username) + '</td>' +
          '<td>' + self.escapeHTML(u.email) + '</td>' +
          '<td>' + roleBadge + '</td>' +
          '<td>' + statusBadge + '</td>' +
          '<td>' + self.escapeHTML(self.fmtDate(u.last_login)) + '</td>' +
          '<td>' + actions + '</td>' +
          '</tr>';
      }).join('');
    },

    updateUserField: function (userId, field, value) {
      var self = this;
      var payload = { user_id: userId };
      payload[field] = value;
      var label = field === 'role' ? 'Mengubah role...' : 'Mengubah status...';
      this.api('update_user', payload, label).then(function (res) {
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.toast(res.message, 'success');
        self.refreshUsers();
      }).catch(function (err) { self.toast(err.message, 'error'); });
    }
  };

  window.App = App;
  document.addEventListener('DOMContentLoaded', function () { App.init(); });
})();
