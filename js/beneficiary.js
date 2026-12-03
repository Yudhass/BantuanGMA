(function (App) {
  'use strict';

    // ── Beneficiary Module (UMKM / Living Cost) ──────────────
  App.mountBeneficiarySections = function () {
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
  };

  App.renderBeneficiaryShell = function (moduleKey) {
      var mod = this.modules[moduleKey];
      var t = this.byId('beneficiaryTitle-' + moduleKey);
      var s = this.byId('beneficiarySubtitle-' + moduleKey);
      if (t) t.textContent = mod.title;
      if (s) s.textContent = mod.subtitle + '. Cari, filter, tambah, dan kelola data.';
  };

  App.loadBeneficiaries = function (moduleKey) {
      var self = this;
      var mod = this.modules[moduleKey];
      this.api(mod.listAction, {}, 'Memuat data...').then(function (res) {
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.state.beneficiaries[moduleKey] = res.data || [];
        self.applyBeneficiaryFilters(moduleKey);
      }).catch(function (err) { self.toast(err.message, 'error'); });
  };

  App.refreshCurrentModule = function () {
      var view = this.state.currentView;
      if (view === 'umkm' || view === 'living_cost') this.loadBeneficiaries(view);
  };

  App.applyBeneficiaryFilters = function (moduleKey) {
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
  };

  App.renderBeneficiaryTable = function (moduleKey, rows) {
      var tbody = this.byId('beneficiaryTableBody-' + moduleKey);
      var cards = this.byId('beneficiaryCardList-' + moduleKey);
      var self = this;
      var canManageData = !!(this.state.user && (this.state.user.role === 'admin' || this.state.user.role === 'surveyor'));

      if (!rows.length) {
        if (tbody) tbody.innerHTML = '<tr><td colspan="9" class="empty-cell">Tidak ada data.</td></tr>';
        if (cards) cards.innerHTML = '<div class="empty-card">Tidak ada data.</div>';
        return;
      }

      if (tbody) {
        tbody.innerHTML = rows.map(function (r) {
          var f1u = r.foto_url_1 || '';
          var f2u = r.foto_url_2 || '';
          var f1t = r.foto_updated_at_1 ? ('Diupdate: ' + self.fmtDateTime(r.foto_updated_at_1)) : ''; var foto1 = f1u ? '<img class="thumb" src="' + self.escapeHTML(f1u) + '" alt="foto lama" style="cursor:pointer" onclick="App.openImageViewer(\'' + self.escapeHTML(f1u) + '\',\'Foto 1 (Lama)\',\'' + self.escapeHTML(f1t) + '\')">' : '<div class="thumb-placeholder"><i class="ph ph-user"></i></div>';
          var f2t = r.foto_updated_at_2 ? ('Diupdate: ' + self.fmtDateTime(r.foto_updated_at_2)) : ''; var foto2 = f2u ? '<img class="thumb" src="' + self.escapeHTML(f2u) + '" alt="foto baru" style="cursor:pointer" onclick="App.openImageViewer(\'' + self.escapeHTML(f2u) + '\',\'Foto 2 (Baru)\',\'' + self.escapeHTML(f2t) + '\')">' : '<div class="thumb-placeholder"><i class="ph ph-user"></i></div>';
          var badge = self.badgeLayak(r.layak_gma);
          var actions = '<div class="action-btns">';
          actions += '<button class="icon-btn" title="Lihat Data" onclick="App.openBeneficiaryDetail(\'' + moduleKey + '\',\'' + self.escapeHTML(r.id) + '\')"><i class="ph ph-eye"></i></button>';
          if (canManageData) actions += '<button class="icon-btn" title="Perbarui Data" onclick="App.openBeneficiaryForm(\'' + moduleKey + '\',\'' + self.escapeHTML(r.id) + '\')"><i class="ph ph-pencil-simple"></i></button>';
          if (canManageData) actions += '<button class="icon-btn danger" title="Hapus" onclick="App.confirmDeleteBeneficiary(\'' + moduleKey + '\',\'' + self.escapeHTML(r.id) + '\')"><i class="ph ph-trash"></i></button>';
          actions += '</div>';
          return '<tr>' +
            '<td>' + foto1 + '</td>' +
            '<td>' + foto2 + '</td>' +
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
          var f1u = r.foto_url_1 || '';
          var f2u = r.foto_url_2 || '';
          var f1t = r.foto_updated_at_1 ? ('Diupdate: ' + self.fmtDateTime(r.foto_updated_at_1)) : ''; var foto1 = f1u ? '<img class="thumb" src="' + self.escapeHTML(f1u) + '" alt="foto lama" style="cursor:pointer" onclick="App.openImageViewer(\'' + self.escapeHTML(f1u) + '\',\'Foto 1 (Lama)\',\'' + self.escapeHTML(f1t) + '\')">' : '<div class="thumb-placeholder"><i class="ph ph-user"></i></div>';
          var f2t = r.foto_updated_at_2 ? ('Diupdate: ' + self.fmtDateTime(r.foto_updated_at_2)) : ''; var foto2 = f2u ? '<img class="thumb" src="' + self.escapeHTML(f2u) + '" alt="foto baru" style="cursor:pointer" onclick="App.openImageViewer(\'' + self.escapeHTML(f2u) + '\',\'Foto 2 (Baru)\',\'' + self.escapeHTML(f2t) + '\')">' : '<div class="thumb-placeholder"><i class="ph ph-user"></i></div>';
          var actions = '';
          actions += '<button class="btn btn-outline" onclick="App.openBeneficiaryDetail(\'' + moduleKey + '\',\'' + self.escapeHTML(r.id) + '\')"><i class="ph ph-eye"></i><span>Lihat</span></button>';
          if (canManageData) actions += '<button class="btn btn-outline" onclick="App.openBeneficiaryForm(\'' + moduleKey + '\',\'' + self.escapeHTML(r.id) + '\')"><i class="ph ph-pencil-simple"></i><span>Edit</span></button>';
          if (canManageData) actions += '<button class="btn btn-danger" onclick="App.confirmDeleteBeneficiary(\'' + moduleKey + '\',\'' + self.escapeHTML(r.id) + '\')"><i class="ph ph-trash"></i><span>Hapus</span></button>';
          return '<div class="data-card">' +
            '<div class="data-card-head">' +
              '<div class="data-card-photos">' + foto1 + foto2 + '</div>' +
              '<div class="data-card-title"><strong>' + self.escapeHTML(r.nama) + '</strong><span>' + self.escapeHTML(r.id) + '</span></div>' +
              '<div class="data-card-status">' + self.badgeLayak(r.layak_gma) + '</div>' +
            '</div>' +
            '<div class="data-card-meta">' +
              '<div class="meta-item meta-full"><span class="meta-label">Alamat</span><span class="meta-value">' + self.escapeHTML(r.alamat) + '</span></div>' +
              '<div class="meta-item"><span class="meta-label">Usia</span><span class="meta-value">' + self.escapeHTML(String(r.usia || '-')) + '</span></div>' +
              '<div class="meta-item"><span class="meta-label">Usaha</span><span class="meta-value">' + self.escapeHTML(r.punya_usaha || '-') + '</span></div>' +
              '<div class="meta-item meta-full"><span class="meta-label">Update</span><span class="meta-value">' + self.escapeHTML(self.fmtDate(r.updated_at || r.created_at)) + '</span></div>' +
            '</div>' +
            (actions ? '<div class="data-card-actions">' + actions + '</div>' : '') +
            '</div>';
        }).join('');
      }
  };


    // ── Beneficiary Form / CRUD ──────────────────────────────

  App.openImageViewer = function (url, label, meta) {
    if (!url) return;
    var self = this;
    var mb=this.byId('modalBody'), mo=this.byId('modalOverlay'), mt=this.byId('modalTitle'); if(!mb||!mo||!mt) return;
    mt.textContent = label || 'Lihat Foto';
    var metaHtml = meta ? '<div style="font-size:.85rem;color:var(--muted)">' + self.escapeHTML(meta) + '</div>' : '';
    mb.innerHTML =
      '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;min-height:60vh;width:100%">' +
      '<img src="' + self.escapeHTML(url) + '" alt="' + self.escapeHTML(label || 'Foto') + '" style="max-width:100%;max-height:72vh;object-fit:contain;border-radius:12px;border:1px solid var(--line);margin:0 auto;display:block">' +
      metaHtml +
      '<a class="btn btn-outline" href="' + self.escapeHTML(url) + '" target="_blank" rel="noopener">Buka Tab Baru</a>' +
      '</div>';
    var _mo=this.byId('modalOverlay'); if(_mo) _mo.classList.remove('hidden');
  };

  App.openBeneficiaryDetail = function (moduleKey, id) {
    moduleKey = moduleKey || this.state.currentView;
    if (moduleKey !== 'umkm' && moduleKey !== 'living_cost') moduleKey = this.state.currentModule;
    var mod = this.modules[moduleKey];
    var rows = this.state.beneficiaries[moduleKey] || [];
    var record = null;
    for (var i = 0; i < rows.length; i++) { if (String(rows[i].id) === String(id)) { record = rows[i]; break; } }
    if (!record) { this.toast('Data tidak ditemukan.', 'error'); return; }
    var self = this;
    var f1 = record.foto_url_1 || '';
    var f2 = record.foto_url_2 || '';
    var foto = function(url, label, updatedAt) {
      var meta = updatedAt ? ('Diupdate: ' + self.fmtDateTime(updatedAt)) : '';
      var img = url
        ? '<img src="' + self.escapeHTML(url) + '" alt="' + self.escapeHTML(label) + '" style="width:100%;max-width:220px;border-radius:10px;border:1px solid var(--line);cursor:pointer" onclick="App.openImageViewer(\'' + self.escapeHTML(url) + '\',\'' + self.escapeHTML(label) + '\',\'' + self.escapeHTML(meta) + '\')">'
        : '<div class="photo-placeholder">Belum ada</div>';
      var metaLine = meta ? '<div style="font-size:.72rem;color:var(--muted);margin-top:4px">' + self.escapeHTML(meta) + '</div>' : '';
      return '<div style="flex:1;min-width:140px"><div style="font-size:.75rem;color:var(--muted);margin-bottom:4px">' + label + '</div>' + img + metaLine + '</div>';
    };
    var row = function(label, val) {
      return '<div style="display:grid;grid-template-columns:160px 1fr;gap:8px;padding:8px 0;border-bottom:1px solid var(--line)"><div style="color:var(--muted);font-size:.85rem">' + label + '</div><div style="white-space:pre-wrap">' + self.escapeHTML(val == null || val === '' ? '-' : String(val)) + '</div></div>';
    };
    var canManageData = !!(this.state.user && (this.state.user.role === 'admin' || this.state.user.role === 'surveyor'));
    var mb=this.byId('modalBody'), mo=this.byId('modalOverlay'), mt=this.byId('modalTitle'); if(!mb||!mo||!mt) return;
    mt.textContent = 'Lihat Data - ' + mod.title;
    mb.innerHTML =
      '<div>' +
      row('ID', record.id) +
      row('Nama', record.nama) +
      row('Alamat', record.alamat) +
      row('Tanggal Lahir', record.tanggal_lahir) +
      row('Usia', record.usia) +
      row('Punya Usaha', record.punya_usaha) +
      row('Status Kelayakan GMA', record.layak_gma) +
      row('Catatan Lainnya', record.catatan_lainnya) +
      row('Riwayat Bantuan', record.riwayat_bantuan) +
      row('Dibuat Oleh', record.created_by) +
      row('Dibuat Pada', record.created_at) +
      row('Diperbarui Oleh', record.updated_by) +
      row('Diperbarui Pada', record.updated_at) +
      '<div style="padding:10px 0"><div style="color:var(--muted);font-size:.85rem;margin-bottom:8px">Foto</div><div style="display:flex;gap:12px;flex-wrap:wrap">' + foto(f1,'Foto 1 (Lama)', record.foto_updated_at_1) + foto(f2,'Foto 2 (Baru)', record.foto_updated_at_2) + '</div></div>' +
      '<div style="padding:10px 0"><div style="color:var(--muted);font-size:.85rem;margin-bottom:8px">Log Pembaruan</div><div class="hint" style="white-space:pre-wrap;max-height:180px;overflow:auto;background:var(--bg-soft);padding:10px;border-radius:8px">' + self.escapeHTML(record.update_log || '-') + '</div></div>' +
      '<div class="form-actions" style="margin-top:12px"><button type="button" class="btn btn-ghost" onclick="App.closeModal()">Tutup</button>' +
      (canManageData ? '<button type="button" class="btn btn-primary" onclick="App.closeModal();App.openBeneficiaryForm(\'' + moduleKey + '\',\'' + self.escapeHTML(record.id) + '\')"><i class="ph ph-pencil-simple"></i><span>Perbarui Data</span></button>' : '') +
      '</div></div>';
    var _mo=this.byId('modalOverlay'); if(_mo) _mo.classList.remove('hidden');
  };

  App.openBeneficiaryForm = function (moduleKey, id) {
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
      var mb=this.byId('modalBody'), mo=this.byId('modalOverlay'), mt=this.byId('modalTitle'); if(!mb||!mo||!mt) return;
      mt.textContent = (isEdit ? 'Edit ' : 'Tambah ') + mod.title;
      mb.innerHTML = tpl.innerHTML;
      mo.classList.remove('hidden');
      this.state.photoBase64 = '';

      var layakSelect = this.byId('bf_layak_gma');
      var layakHint = this.byId('bf_layak_hint');
      if (layakSelect) layakSelect.disabled = false;
      if (layakHint) layakHint.textContent = 'Pilih status kelayakan GMA sesuai hasil verifikasi.';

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
        if (layakSelect) layakSelect.disabled = false;
      }
  };


  App.updateAgeFromBirthdate = function () {
      var val = this.byId('bf_tanggal_lahir').value;
      if (!val) { this.byId('bf_usia').value = ''; return; }
      var dob = new Date(val + 'T00:00:00');
      var today = new Date();
      var age = today.getFullYear() - dob.getFullYear();
      var m = today.getMonth() - dob.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
      this.byId('bf_usia').value = age >= 0 ? age : 0;
  };

  App.triggerPhotoPick = function (mode) {
      var id = mode === 'camera' ? 'bf_foto_camera' : 'bf_foto_file';
      var input = this.byId(id);
      if (input) input.click();
  };

  App.handlePhotoSelect = function (e) {
      var self = this;
      var file = e.target.files && e.target.files[0];
      if (!file) { return; }
      if (!file.type.match(/^image\//)) { self.toast('File harus berupa gambar.', 'error'); return; }
      self.showLoading('Memproses foto...');
      this.compressImage(file, 1024, 0.8).then(function (dataUrl) {
        self.hideLoading();
        self.state.photoBase64 = dataUrl;
        var prev = self.byId('bf_foto_preview_new');
        var phn = self.byId('bf_foto_placeholder_new');
        if (prev) { prev.src = dataUrl; prev.classList.remove('hidden'); }
        if (phn) { phn.classList.add('hidden'); }
        var cam = self.byId('bf_foto_camera'); if (cam) cam.value = '';
        var fil = self.byId('bf_foto_file'); if (fil) fil.value = '';
      }).catch(function (err) {
        self.hideLoading();
        self.toast(err.message || 'Gagal memproses foto.', 'error');
      });
  };

  App.compressImage = function (file, maxWidth, quality) {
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
  };

  App.handleBeneficiarySubmit = function (e) {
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
  };

  App.confirmDeleteBeneficiary = function (moduleKey, id) {
      var self = this;
      var mod = this.modules[moduleKey];
      this.confirmDialog({
        title: 'Hapus Data',
        message: 'Apakah kamu yakin ingin menghapus data ini?<br><span style="color:var(--danger)">Foto terkait di Drive juga akan dipindahkan ke sampah. Tindakan ini tidak dapat dibatalkan.</span>',
        confirmText: 'Hapus Data',
        cancelText: 'Batal',
        danger: true
      }).then(function (ok) {
        if (!ok) return;
        self.api(mod.deleteAction, { id: id }, 'Menghapus data...').then(function (res) {
          if (!res.status) { self.toast(res.message, 'error'); return; }
          self.toast(res.message, 'success');
          self.loadBeneficiaries(moduleKey);
        }).catch(function (err) { self.toast(err.message, 'error'); });
      });
  };
})(window.App);
