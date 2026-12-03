(function (App) {
  'use strict';


    // ── Settings (Admin) ─────────────────────────────────────
  App.refreshSettings = function () {
      var self = this;
      this.api('get_settings', {}, 'Memuat settings...').then(function (res) {
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.state.settings = res.data || [];
        self.renderSettings();
      }).catch(function (err) { self.toast(err.message, 'error'); });
  };

  App.renderSettings = function () {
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
  };

  App.openSettingModal = function (key) {
      var setting = null;
      for (var i = 0; i < this.state.settings.length; i++) {
        if (this.state.settings[i].setting_key === key) { setting = this.state.settings[i]; break; }
      }
      if (!setting) return;
      var mb=this.byId('modalBody'), mo=this.byId('modalOverlay'), mt=this.byId('modalTitle'); if(!mb||!mo||!mt) return;
      mt.textContent = 'Edit Setting';
      mb.innerHTML =
        '<form onsubmit="App.saveSetting(event)" class="form-grid">' +
        '<div class="form-group col-2"><label>Key</label><input type="text" id="set_key" value="' + this.escapeHTML(setting.setting_key) + '" readonly></div>' +
        '<div class="form-group col-2"><label>Value</label><textarea id="set_value" rows="3">' + this.escapeHTML(String(setting.setting_value || '')) + '</textarea></div>' +
        '<div class="form-group"><label>Category</label><input type="text" id="set_category" value="' + this.escapeHTML(setting.category || '') + '"></div>' +
        '<div class="form-group"><label>Updated By</label><input type="text" value="' + this.escapeHTML(this.state.user.username || '') + '" readonly></div>' +
        '<div class="form-group col-2"><label>Description</label><textarea id="set_desc" rows="2">' + this.escapeHTML(setting.description || '') + '</textarea></div>' +
        '<div class="form-actions col-2"><button type="button" class="btn btn-ghost" onclick="App.closeModal()">Batal</button><button type="submit" class="btn btn-primary" id="setSaveBtn">Simpan</button></div>' +
        '</form>';
      this.byId('modalOverlay').classList.remove('hidden');
  };

  App.saveSetting = function (e) {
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
  };
})(window.App);
