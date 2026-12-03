(function (App) {
  'use strict';


    // ── Dashboard ────────────────────────────────────────────
  App.loadDashboard = function () {
      var self = this;
      this.api('dashboard_summary', {}, 'Memuat dashboard...').then(function (res) {
        if (!res.status) { self.toast(res.message, 'error'); return; }
        self.renderDashboard(res.data || {});
      }).catch(function (err) { self.toast(err.message, 'error'); });
  };

  App.renderDashboard = function (data) {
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
  };

  App.setSummary = function (prefix, stats) {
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
  };

})(window.App);
