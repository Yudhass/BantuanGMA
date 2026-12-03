(function (App) {
  'use strict';

    // ── Auth / Session ───────────────────────────────────────
  App.showAuth = function () {
      this.state.user = null;
      this.state.token = '';
      localStorage.removeItem('gma_token');
      localStorage.removeItem('gma_user');
      var current = (location.pathname.split('/').pop() || '');
      if (current !== 'login.html') { location.href = 'login.html'; return; }
      var sb = this.byId('sidebar'); if (sb) sb.classList.add('hidden');
      var mt = this.byId('menuToggle'); if (mt) mt.classList.add('hidden');
      var tu = this.byId('topbarUser'); if (tu) tu.classList.add('hidden');
      var lo = this.byId('logoutBtn'); if (lo) lo.classList.add('hidden');
      this.showView('auth');
      if (this.updateMobileNav) this.updateMobileNav();
      this.setPageMeta('Masuk', 'Sistem Pendataan & Verifikasi Bantuan');
  };

  App.switchAuthTab = function (tab) {
      var loginForm = this.byId('loginForm');
      var regForm = this.byId('registerForm');
      var t1 = this.byId('tabLoginBtn');
      var t2 = this.byId('tabRegisterBtn');
      var isLogin = tab === 'login';
      loginForm.classList.toggle('hidden', !isLogin);
      regForm.classList.toggle('hidden', isLogin);
      t1.classList.toggle('active', isLogin);
      t2.classList.toggle('active', !isLogin);
  };

  App.togglePassword = function (inputId, btn) {
      var input = this.byId(inputId);
      var icon = btn.querySelector('.ph');
      if (input.type === 'password') {
        input.type = 'text';
        icon.className = 'ph ph-eye-slash';
      } else {
        input.type = 'password';
        icon.className = 'ph ph-eye';
      }
  };

  App.handleLogin = function (e) {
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
        localStorage.setItem('gma_user', JSON.stringify(self.state.user));
        self.toast('Login berhasil.', 'success');
        location.href = 'dashboard.html';
      }).catch(function (err) { btn.disabled = false; self.toast(err.message, 'error'); });
  };

  App.handleRegister = function (e) {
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
  };

  App.validateSession = function (opts) {
      var self = this;
      opts = opts || {};
      var silent = !!opts.silent;
      if (!silent) this.showLoading('Memvalidasi sesi...');
      this.api('validate_session', {}, null).then(function (res) {
        if (!silent) self.hideLoading();
        if (!res.status) { if (!silent) self.toast(res.message, 'warning'); self.showAuth(); return; }
        self.state.user = res.data.user;
        localStorage.setItem('gma_user', JSON.stringify(self.state.user));
        if (self.updateUserUI) self.updateUserUI();
        if (!silent) {
          var page = self.currentPage();
          if (page === 'auth') { location.href = 'dashboard.html'; return; }
          var allowed = ['dashboard','umkm','living_cost','settings','users'];
          if (allowed.indexOf(page) !== -1) { self.renderCurrentPage(page); }
          else { console.warn('[validateSession] unknown page', page); }
        }
      }).catch(function (err) {
        if (!silent) { self.hideLoading(); self.toast(err.message, 'error'); self.showAuth(); }
        else { console.warn('[validateSession]', err); }
      });
  };

  App.logout = function () {
      var self = this;
      this.showLoading('Keluar...');
      this.api('logout', {}, null).finally(function () {
        self.hideLoading();
        localStorage.removeItem('gma_user');
        self.showAuth();
        self.toast('Anda telah keluar.', 'success');
      });
  };

  App.enterApp = function () {
      var target = this.currentPage();
      var allowed = ['dashboard','umkm','living_cost','settings','users'];
      if (allowed.indexOf(target) === -1) target = 'dashboard';
      var file = this.pageFile(target);
      var current = (location.pathname.split('/').pop() || '');
      if (file && current !== file) { location.href = file; return; }
      this.renderCurrentPage(target);
  };

  App.updateUserUI = function () {
      var user = this.state.user || {};
      var initials = (user.nama_lengkap || user.username || 'U').trim().charAt(0).toUpperCase();
      var set = function(id, val){ var el=document.getElementById(id); if(el) el.textContent=val; };
      set('sidebarAvatar', initials);
      set('sidebarUserName', user.nama_lengkap || user.username || '-');
      set('sidebarUserRole', user.role || '-');
      set('topbarUserName', user.username || '-');
      set('topbarRoleBadge', user.role || '-');
      var isAdmin = user.role === 'admin';
      this.qsa('.admin-only').forEach(function (el) { el.style.display = isAdmin ? '' : 'none'; });
      if (this.updateMobileNav) this.updateMobileNav();
  };

})(window.App);
