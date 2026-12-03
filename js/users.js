(function (App) {
  'use strict';


    // ── Users (Admin) ────────────────────────────────────────
  App.refreshUsers = function () {
      var self = this;
      this.api('get_users', {}, 'Memuat user...').then(function (res) {
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.state.users = res.data || [];
        self.renderUsers();
      }).catch(function (err) { self.toast(err.message, 'error'); });
  };

  App.renderUsers = function () {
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
        actions += '<button class="icon-btn" title="Edit User" onclick="App.openEditUserModal(\'' + self.escapeHTML(u.user_id) + '\')"><i class="ph ph-pencil-simple"></i></button>';
        actions += '<button class="icon-btn" title="Ubah Role" onclick="App.updateUserField(\'' + self.escapeHTML(u.user_id) + '\',\'role\',\'' + toggleRole + '\')"><i class="ph ph-arrows-left-right"></i></button>';
        if (!isSelf) actions += '<button class="icon-btn" title="Ubah Status" onclick="App.updateUserField(\'' + self.escapeHTML(u.user_id) + '\',\'status\',\'' + toggleStatus + '\')"><i class="ph ' + (u.status === 'active' ? 'ph-user-minus' : 'ph-user') + '"></i></button>';
        if (!isSelf) actions += '<button class="icon-btn danger" title="Hapus User" onclick="App.confirmDeleteUser(\'' + self.escapeHTML(u.user_id) + '\',\'' + self.escapeHTML(u.username || u.nama_lengkap || '') + '\')"><i class="ph ph-trash"></i></button>';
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
  };

  App.updateUserField = function (userId, field, value) {
      var self = this;
      var payload = { user_id: userId };
      payload[field] = value;
      var label = field === 'role' ? 'Mengubah role...' : 'Mengubah status...';
      this.api('update_user', payload, label).then(function (res) {
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.toast(res.message, 'success');
        self.refreshUsers();
      }).catch(function (err) { self.toast(err.message, 'error'); });
  };

  App.openAddUserModal = function () {
    var mb=this.byId('modalBody'), mo=this.byId('modalOverlay'), mt=this.byId('modalTitle'); if(!mb||!mo||!mt) return;
    mt.textContent = 'Tambah User';
    mb.innerHTML =
      '<form onsubmit="App.handleCreateUser(event)" class="form-grid">' +
      '<div class="form-group col-2"><label for="nu_nama">Nama Lengkap *</label><input id="nu_nama" required minlength="3"></div>' +
      '<div class="form-group"><label for="nu_username">Username *</label><input id="nu_username" required pattern="[a-z0-9_.]{3,30}" placeholder="huruf kecil, angka, _ atau ."></div>' +
      '<div class="form-group"><label for="nu_email">Email *</label><input id="nu_email" type="email" required></div>' +
      '<div class="form-group"><label for="nu_password">Password *</label><input id="nu_password" type="password" required minlength="8" placeholder="Minimal 8 karakter"></div>' +
      '<div class="form-group"><label for="nu_role">Role</label><select id="nu_role"><option value="surveyor">surveyor</option><option value="admin">admin</option></select></div>' +
      '<div class="form-group"><label for="nu_status">Status</label><select id="nu_status"><option value="active">active</option><option value="inactive">inactive</option></select></div>' +
      '<div class="form-actions col-2"><button type="button" class="btn btn-ghost" onclick="App.closeModal()">Batal</button><button type="submit" class="btn btn-primary" id="nu_submit">Simpan</button></div>' +
      '</form>';
    var _mo=this.byId('modalOverlay'); if(_mo) _mo.classList.remove('hidden');
  };

  App.handleCreateUser = function (e) {
    e.preventDefault();
    var self = this;
    var payload = {
      nama_lengkap: this.byId('nu_nama').value.trim(),
      username: this.byId('nu_username').value.trim().toLowerCase(),
      email: this.byId('nu_email').value.trim().toLowerCase(),
      password: this.byId('nu_password').value,
      role: this.byId('nu_role').value,
      status: this.byId('nu_status').value
    };
    var btn = this.byId('nu_submit'); if (btn) btn.disabled = true;
    this.api('create_user', payload, 'Menyimpan user...').then(function (res) {
      if (btn) btn.disabled = false;
      if (!res.status) { self.toast(res.message, 'error'); return; }
      self.toast(res.message, 'success');
      self.closeModal();
      self.refreshUsers();
    }).catch(function (err) { if (btn) btn.disabled = false; self.toast(err.message, 'error'); });
  };

  App.openEditUserModal = function (userId) {
      var user = null;
      for (var i = 0; i < (this.state.users || []).length; i++) {
        if (String(this.state.users[i].user_id) === String(userId)) { user = this.state.users[i]; break; }
      }
      if (!user) { this.toast('User tidak ditemukan.', 'error'); return; }
      var isSelf = String(user.user_id) === String(this.state.user.user_id);
      var mb=this.byId('modalBody'), mo=this.byId('modalOverlay'), mt=this.byId('modalTitle'); if(!mb||!mo||!mt) return;
      mt.textContent = 'Edit User';
      mb.innerHTML =
        '<form onsubmit="App.handleAdminUpdateUser(event)" class="form-grid">' +
        '<input type="hidden" id="eu_id" value="' + this.escapeHTML(user.user_id) + '">' +
        '<div class="form-group col-2"><label for="eu_nama">Nama Lengkap *</label><input id="eu_nama" required minlength="3" value="' + this.escapeHTML(user.nama_lengkap || '') + '"></div>' +
        '<div class="form-group"><label for="eu_username">Username *</label><input id="eu_username" required pattern="[a-z0-9_.]{3,30}" value="' + this.escapeHTML(user.username || '') + '"></div>' +
        '<div class="form-group"><label for="eu_email">Email *</label><input id="eu_email" type="email" required value="' + this.escapeHTML(user.email || '') + '"></div>' +
        '<div class="form-group"><label for="eu_role">Role</label><select id="eu_role"' + (isSelf ? ' disabled' : '') + '><option value="surveyor"' + (user.role==='surveyor'?' selected':'') + '>surveyor</option><option value="admin"' + (user.role==='admin'?' selected':'') + '>admin</option></select>' + (isSelf ? '<small class="hint">Role akun sendiri tidak dapat diubah.</small>' : '') + '</div>' +
        '<div class="form-group"><label for="eu_status">Status</label><select id="eu_status"' + (isSelf ? ' disabled' : '') + '><option value="active"' + (user.status==='active'?' selected':'') + '>active</option><option value="inactive"' + (user.status==='inactive'?' selected':'') + '>inactive</option></select>' + (isSelf ? '<small class="hint">Status akun sendiri tidak dapat dinonaktifkan.</small>' : '') + '</div>' +
        '<div class="form-group col-2"><label for="eu_password">Password Baru</label><input id="eu_password" type="password" minlength="8" placeholder="Kosongkan jika tidak diubah"><small class="hint">Isi hanya jika ingin reset password user.</small></div>' +
        '<div class="form-actions col-2"><button type="button" class="btn btn-ghost" onclick="App.closeModal()">Batal</button><button type="submit" class="btn btn-primary" id="eu_submit"><i class="ph ph-floppy-disk"></i><span>Simpan</span></button></div>' +
        '</form>';
      var _mo=this.byId('modalOverlay'); if(_mo) _mo.classList.remove('hidden');
    };

    App.handleAdminUpdateUser = function (e) {
      e.preventDefault();
      var self = this;
      var payload = {
        user_id: this.byId('eu_id').value.trim(),
        nama_lengkap: this.byId('eu_nama').value.trim(),
        username: this.byId('eu_username').value.trim().toLowerCase(),
        email: this.byId('eu_email').value.trim().toLowerCase(),
        role: this.byId('eu_role').value,
        status: this.byId('eu_status').value,
        password: this.byId('eu_password').value
      };
      var btn = this.byId('eu_submit'); if (btn) btn.disabled = true;
      this.api('admin_update_user', payload, 'Menyimpan perubahan...').then(function (res) {
        if (btn) btn.disabled = false;
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.toast(res.message, 'success');
        self.closeModal();
        self.refreshUsers();
        if (String(payload.user_id) === String(self.state.user.user_id)) {
          self.state.user.nama_lengkap = payload.nama_lengkap;
          self.state.user.email = payload.email;
          self.state.user.username = payload.username;
          localStorage.setItem('gma_user', JSON.stringify(self.state.user));
          if (self.updateUserUI) self.updateUserUI();
        }
      }).catch(function (err) { if (btn) btn.disabled = false; self.toast(err.message, 'error'); });
    };

    App.loadMyProfile = function () {
      var self = this;
      this.api('me', {}, 'Memuat profil...').then(function (res) {
        if (!res.status) { self.toast(res.message, 'error'); return; }
        var u = res.data || {};
        var set = function(id, val){ var el=self.byId(id); if(el) el.value = val == null ? '' : String(val); };
        set('pf_user_id', u.user_id);
        set('pf_role', u.role);
        set('pf_nama', u.nama_lengkap);
        set('pf_username', u.username);
        set('pf_email', u.email);
        set('pf_status', u.status);
        set('pf_last_login', self.fmtDateTime ? self.fmtDateTime(u.last_login) : (u.last_login || '-'));
        set('pf_current_password', '');
        set('pf_new_password', '');
      }).catch(function (err) { self.toast(err.message, 'error'); });
    };

    App.handleProfileSave = function (e) {
      e.preventDefault();
      var self = this;
      var payload = {
        nama_lengkap: this.byId('pf_nama').value.trim(),
        email: this.byId('pf_email').value.trim().toLowerCase(),
        current_password: this.byId('pf_current_password').value,
        password: this.byId('pf_new_password').value
      };
      var btn = this.byId('pf_saveBtn'); if (btn) btn.disabled = true;
      this.api('update_profile', payload, 'Menyimpan profil...').then(function (res) {
        if (btn) btn.disabled = false;
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.toast(res.message, 'success');
        if (res.data) {
          self.state.user = Object.assign({}, self.state.user || {}, res.data);
          localStorage.setItem('gma_user', JSON.stringify(self.state.user));
          if (self.updateUserUI) self.updateUserUI();
        }
        self.loadMyProfile();
      }).catch(function (err) { if (btn) btn.disabled = false; self.toast(err.message, 'error'); });
    };

    App.confirmDeleteUser = function (userId, label) {
    var self = this;
    var name = label ? '<strong>"' + this.escapeHTML(label) + '"</strong>' : 'ini';
    this.confirmDialog({
      title: 'Hapus User',
      message: 'Apakah kamu yakin ingin menghapus user ' + name + '?<br><span style="color:var(--danger)">Tindakan ini tidak dapat dibatalkan.</span>',
      confirmText: 'Hapus User',
      cancelText: 'Batal',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      self.api('delete_user', { user_id: userId }, 'Menghapus user...').then(function (res) {
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.toast(res.message, 'success');
        self.refreshUsers();
      }).catch(function (err) { self.toast(err.message, 'error'); });
    });
  };
})(window.App);
