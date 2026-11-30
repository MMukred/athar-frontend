/**
 * View: Certificates (list + generate + public verify)
 */
(function () {
  "use strict";

  const { App, t, formatDate, ic, showToast, hasPermission, navigateTo, escapeHtml } = window.AtharCore;

  // =========================================================================
  // Certificates List
  // =========================================================================
  function renderCertificatesList(container) {
    const state = window.AtharStore.getState();
    const canCreate = hasPermission("certificates", "create");
    const isSuper = (App.currentUser && App.currentUser.role === "super_admin");

    container.innerHTML = `
      <div class="view-header">
        <div class="view-header-left">
          <div class="breadcrumb-trail">
            <span class="breadcrumb-item" onclick="window.AtharApp.navigateTo('dashboard')">${t("app_name")}</span>
            <span class="breadcrumb-separator">/</span>
            <span>${t("nav_certificates")}</span>
          </div>
          <h1 class="view-title">${t("certificates_title")}</h1>
          <p class="view-subtitle">${window.AtharTx("Official verifiable credentials with QR codes and tamper verification")}</p>
        </div>
        <div class="view-header-actions">
          <button class="btn btn-secondary btn-sm" onclick="window.AtharApp.navigateTo('public-verify')">${ic("qr_code", 14)} ${window.AtharTx("Public Verification")}</button>
          ${canCreate ? `<button class="btn btn-secondary" id="btn-bulk-cert">${ic("users", 14)} ${App.currentLang === "ar" ? "إصدار جماعي" : "Bulk issue"}</button>` : ''}
          ${canCreate ? `<button class="btn btn-primary" id="btn-add-cert">${ic("award", 14)} ${t("generate_certificate")}</button>` : ''}
        </div>
      </div>

      ${state.certificates.length === 0 ? `
        <div class="card" style="text-align:center; padding:48px;">
          <div style="color:var(--neutral-400); margin-bottom:12px;">${ic("award", 42, { strokeWidth: 1.5 })}</div>
          <div style="font-weight:700; font-size:16px; margin-bottom:4px;">${window.AtharTx("No certificates yet")}</div>
          <p style="color:var(--neutral-500); font-size:13px;">${window.AtharTx("Generate your first certificate for a volunteer with approved hours.")}</p>
          <p class="empty-state-hint">${window.AtharTx("Tip: a volunteer needs ≥ the configured approved hours (Settings) and no active certificate.")}</p>
        </div>
      ` : `
        <div class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th>${window.AtharTx("Certificate No.")}</th>
                <th>${window.AtharTx("Volunteer")}</th>
                <th>${window.AtharTx("Approved Hours")}</th>
                <th>${window.AtharTx("Issue Date")}</th>
                <th>${window.AtharTx("Language")}</th>
                <th>${window.AtharTx("Status")}</th>
                <th style="text-align:right;">${window.AtharTx("Actions")}</th>
              </tr>
            </thead>
            <tbody>
              ${state.certificates.map(cert => {
      const vol = state.volunteers.find(v => v.id === cert.volunteer_id);
      const isDraft = cert.status === 'draft';
      const isIssued = cert.status === 'issued';
      const isRevoked = cert.status === 'revoked';
      return `
                  <tr class="cert-status-${cert.status}">
                    <td>
                      <span class="cert-no" style="color:${isDraft ? 'var(--neutral-500)' : 'var(--primary)'};">
                        ${escapeHtml(cert.certificate_no || 'DRAFT (Unassigned)')}
                      </span>
                    </td>
                    <td>
                      <div style="font-weight:700; cursor:pointer;" onclick="window.AtharApp.navigateTo('volunteer-profile', {id:'${cert.volunteer_id}'})">
                        ${escapeHtml(vol ? (App.currentLang === 'ar' ? (vol.full_name_ar || vol.full_name) : vol.full_name) : 'Volunteer')}
                      </div>
                    </td>
                    <td><span class="cert-hours-chip">${cert.total_hours} h</span></td>
                    <td>${formatDate(cert.issue_date)}</td>
                    <td><span class="badge badge-neutral">${(cert.language || 'ar').toUpperCase()}</span></td>
                    <td>
                      <span class="badge ${isIssued ? 'badge-success' : isDraft ? 'badge-warning' : 'badge-danger'}">${t(cert.status)}</span>
                      ${cert.revoked_reason ? `<div style="font-size:10px; color:var(--danger); max-width:180px; margin-top:2px;">${escapeHtml(cert.revoked_reason)}</div>` : ''}
                    </td>
                    <td>
                      <div class="row-actions-cell">
                        <button class="btn btn-secondary btn-sm" data-cert-action="open" data-cert-id="${cert.id}">${t("view")}</button>
                        <div class="action-menu-wrap">
                          <button type="button" class="btn btn-secondary btn-sm action-menu-trigger" data-action-menu="c-${cert.id}" title="${App.currentLang === 'ar' ? 'المزيد' : 'More'}">${ic("more_vertical", 14)}</button>
                          <div class="action-menu-dropdown" data-action-dropdown="c-${cert.id}" hidden>
                            ${isIssued ? `<button type="button" class="action-menu-item" data-cert-action="pdf" data-cert-id="${cert.id}">${ic("download", 14)} PDF</button>` : ''}
                            ${isIssued && vol && vol.whatsapp ? `<button type="button" class="action-menu-item" onclick="window.AtharApp.sendCertWhatsApp('${cert.id}')">${ic("whatsapp", 14)} ${App.currentLang === 'ar' ? 'إرسال' : 'Send'}</button>` : ''}
                            ${isSuper && isIssued ? `<button type="button" class="action-menu-item action-menu-danger" onclick="window.AtharModals.openRevokeCertModal('${cert.id}')">${ic("x_circle", 14)} ${t("revoke_certificate")}</button>` : ''}
                            ${isDraft && isSuper ? `<button type="button" class="action-menu-item" data-cert-action="approve" data-cert-id="${cert.id}">${ic("award", 14)} ${t("approve_and_issue")}</button>` : ''}
                            ${isSuper && isRevoked ? `<button type="button" class="action-menu-item" data-cert-action="reinstate" data-cert-id="${cert.id}">${ic("refresh", 14)} ${App.currentLang === 'ar' ? 'إعادة الشهادة' : 'Reinstate'}</button>` : ''}
                            ${isSuper ? `<button type="button" class="action-menu-item action-menu-danger" data-cert-action="delete" data-cert-id="${cert.id}">${ic("trash", 14)} ${t("delete")}</button>` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    </td>
                  </tr>
                `;
    }).join('')}
            </tbody>
          </table>
        </div>
      `}
    `;

    const addBtn = document.getElementById("btn-add-cert");
    if (addBtn) addBtn.onclick = () => navigateTo("generate-certificate");
    const bulkBtn = document.getElementById("btn-bulk-cert");
    if (bulkBtn) bulkBtn.onclick = () => window.AtharBulkCerts && window.AtharBulkCerts.open();

    // ---- Kebab action menu toggle ----
    container.querySelectorAll("[data-action-menu]").forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = btn.getAttribute("data-action-menu");
        const dd = container.querySelector(`[data-action-dropdown="${id}"]`);
        container.querySelectorAll(".action-menu-dropdown").forEach(d => { if (d !== dd) d.hidden = true; });
        if (dd) dd.hidden = !dd.hidden;
      };
    });

    // ---- Wire row actions ----
    container.querySelectorAll("[data-cert-action]").forEach(btn => {
      btn.onclick = async () => {
        const id = btn.getAttribute("data-cert-id");
        const action = btn.getAttribute("data-cert-action");

        if (action === "open") {
          const cert = state.certificates.find(c => c.id === id);
          if (cert) navigateTo("generate-certificate", { id: cert.volunteer_id, sub: cert.id });
          return;
        }

        if (action === "pdf") {
          btn.disabled = true;
          const orig = btn.innerHTML;
          btn.innerHTML = "…";
          try {
            await window.AtharAPI.certificates.openPdfInNewTab(id);
          } catch (err) {
            showToast(err.message || "Failed to open PDF", "error");
          } finally {
            btn.disabled = false;
            btn.innerHTML = orig;
          }
          return;
        }

        if (action === "approve") {
          btn.disabled = true;
          const orig = btn.innerHTML;
          btn.innerHTML = "Issuing…";
          try {
            const issued = await window.AtharAPI.certificates.approve(id);
            await window.AtharStore.refreshCertificates();
            showToast(`${t("cert_issued_successfully")} (${issued.certificate_no})`, "success");
            renderCertificatesList(container);
          } catch (err) {
            if (err.code === "ALREADY_ISSUED") {
              showToast("This certificate is already issued", "warning");
            } else if (err.code === "REVOKED") {
              showToast("Cannot re-issue a revoked certificate", "error");
            } else {
              showToast(err.message || "Approval failed", "error");
            }
            btn.disabled = false;
            btn.innerHTML = orig;
          }
          return;
        }

        if (action === "reinstate") {
          btn.disabled = true;
          const orig = btn.innerHTML;
          try {
            await window.AtharAPI.certificates.reinstate(id);
            await window.AtharStore.refreshCertificates();
            showToast(App.currentLang === 'ar' ? 'تمت إعادة الشهادة' : 'Certificate reinstated', "success");
            renderCertificatesList(container);
          } catch (err) {
            showToast(err.message || "Reinstate failed", "error");
            btn.disabled = false;
            btn.innerHTML = orig;
          }
          return;
        }

        if (action === "delete") {
          window.AtharCore.showConfirmModal({
            title: App.currentLang === 'ar' ? 'حذف الشهادة' : 'Delete certificate',
            message: App.currentLang === 'ar'
              ? 'حذف هذه الشهادة نهائياً؟ لا يمكن التراجع عن هذا الإجراء.'
              : 'Delete this certificate permanently? This cannot be undone.',
            confirmText: t("delete"),
            isDanger: true,
            onConfirm: async () => {
              try {
                await window.AtharAPI.certificates.delete(id);
                await window.AtharStore.refreshCertificates();
                showToast(App.currentLang === 'ar' ? 'تم حذف الشهادة' : 'Certificate deleted', "warning");
                renderCertificatesList(container);
              } catch (err) {
                showToast(err.message || "Delete failed", "error");
              }
            },
          });
          return;
        }
      };
    });

    // ---- Kebab action menu toggle ----
    container.querySelectorAll("[data-action-menu]").forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = btn.getAttribute("data-action-menu");
        const dd = container.querySelector(`[data-action-dropdown="${id}"]`);
        container.querySelectorAll(".action-menu-dropdown").forEach(d => { if (d !== dd) d.hidden = true; });
        if (dd) dd.hidden = !dd.hidden;
      };
    });
  }

  // =========================================================================
  // Generate Certificate (create draft / approve & issue / download PDF)
  // =========================================================================
  function renderGenerateCertificate(container, volunteerId, certId) {
    const state = window.AtharStore.getState();
    const isSuper = (App.currentUser && App.currentUser.role === "super_admin");
    const canCreate = hasPermission("certificates", "create");

    const existingCert = certId ? state.certificates.find(c => c.id === certId) : null;
    const isDraft = existingCert && existingCert.status === "draft";
    const isIssued = existingCert && existingCert.status === "issued";
    const isRevoked = existingCert && existingCert.status === "revoked";

    // PNG template positioning — defaults tuned to the uploaded template
    const PNG_POS_DEFAULTS = {
      name_top: 46.5, name_left: 51.5, name_font_size: 4.2,
      hours_top: 58.2, hours_left: 48.5, hours_font_size: 2.1,
      qr_top: 73.5, qr_left: 85.5, qr_size: 12.5,
      code_top: 85, code_left: 85.5, code_font_size: 1.4,
    };
    const pngPos = (key) => {
      const raw = parseFloat(localStorage.getItem("cert_png_v2_" + key));
      return Number.isFinite(raw) ? raw : PNG_POS_DEFAULTS[key];
    };

    // Current form state (initialized from existing cert, or defaults)
    let targetVolId = volunteerId
      || (existingCert ? existingCert.volunteer_id : null)
      || ((state.volunteers.find(v => window.AtharStore.isMember(v)) || {}).id)
      || null;
    let certLang = existingCert ? existingCert.language : (App.currentLang === "ar" ? "ar" : "en");
    let startDate = existingCert ? existingCert.period_start : "2025-01-01";
    let endDate = existingCert ? existingCert.period_end : new Date().toISOString().slice(0, 10);

    // ---- Compute preview hours from cache (instant feedback; server computes actual value) ----
    function computeApprovedHours(vId, sDate, eDate) {
      return state.volunteer_hours
        .filter(h => h.volunteer_id === vId && h.status === "approved"
          && (!sDate || h.date >= sDate) && (!eDate || h.date <= eDate))
        .reduce((sum, h) => sum + Number(h.hours), 0);
    }

    // ---- Certificate code + QR (shared by preview and print) ----
    function getCertNumber() {
      return existingCert ? (existingCert.certificate_no || "DRAFT (Unassigned)") : "DRAFT (Unassigned)";
    }
    function getCodeDisplay() {
      return existingCert ? (existingCert.certificate_no || "DRAFT") : "DRAFT";
    }
    function getQrSvg() {
      const qrText = (existingCert && existingCert.qr_code)
        || `${window.location.origin}${window.location.pathname}#public-verify/${getCodeDisplay()}`;
      return window.generateQRCodeSVG(qrText, 100);
    }

    function render() {
      const vol = state.volunteers.find(v => v.id === targetVolId);
      const hoursVal = existingCert
        ? existingCert.total_hours
        : computeApprovedHours(targetVolId, startDate, endDate);
      const hoursDisplay = Number.isFinite(Number(hoursVal))
        ? Number(Number(hoursVal).toFixed(2))
        : hoursVal;
      const certNumber = getCertNumber();
      const codeDisplay = getCodeDisplay();
      const qrSvg = getQrSvg();

      container.innerHTML = `
        <div class="view-header">
          <div class="view-header-left">
            <div class="breadcrumb-trail">
              <span class="breadcrumb-item" onclick="window.AtharApp.navigateTo('certificates')">${t("nav_certificates")}</span>
              <span class="breadcrumb-separator">/</span>
              <span>${existingCert ? (existingCert.certificate_no || "Draft Preview") : t("generate_certificate")}</span>
            </div>
            <h1 class="view-title">${t("generate_certificate")}</h1>
            ${existingCert ? `
              <p class="view-subtitle">
                Status: <span class="badge ${isIssued ? 'badge-success' : isDraft ? 'badge-warning' : 'badge-danger'}">${t(existingCert.status)}</span>
                ${isIssued ? `&bull; Number: <code>${escapeHtml(existingCert.certificate_no)}</code>` : ''}
              </p>
            ` : ''}
          </div>
          <div class="view-header-actions">
            ${isIssued ? `
              <button class="btn btn-secondary" id="btn-open-pdf">${ic("printer", 14)} ${t("print")} / ${t("export_pdf")}</button>
              <button class="btn btn-secondary" id="btn-print-png">${ic("printer", 14)} ${App.currentLang === 'ar' ? 'طباعة (قالب PNG)' : 'Print (PNG template)'}</button>
              <button class="btn btn-primary" id="btn-download-pdf">${ic("download", 14)} ${window.AtharTx("Download")}</button>
            ` : `
              <button class="btn btn-secondary" id="btn-preview-print" style="${App.certUsePngTemplate !== false ? 'display:none;' : ''}">${ic("printer", 14)} ${window.AtharTx("Print Preview")}</button>
              <button class="btn btn-secondary" id="btn-print-png">${ic("printer", 14)} ${App.currentLang === 'ar' ? 'طباعة (قالب PNG)' : 'Print (PNG template)'}</button>
            `}
          </div>
        </div>

        <div class="cert-layout">
          <div class="card">
            <h3 style="font-size:15px; margin-bottom:14px; border-bottom:1px solid var(--neutral-300); padding-bottom:8px;">${window.AtharTx("Configuration")}</h3>

            <div class="form-field" style="margin-bottom:14px;">
              <label class="field-label">${t("volunteer_name")}</label>
              <select class="form-control" id="cert-vol-select" ${existingCert ? 'disabled' : ''}>
                ${state.volunteers.filter(v => window.AtharStore.isMember(v)).map(v => `
                  <option value="${v.id}" ${v.id === targetVolId ? 'selected' : ''}>
                    ${escapeHtml(App.currentLang === 'ar' ? (v.full_name_ar || v.full_name) : v.full_name)}
                  </option>
                `).join('')}
              </select>
            </div>

            <div class="form-field" style="margin-bottom:14px;">
              <label class="field-label">${window.AtharTx("Period Range")}</label>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                <input type="date" id="cert-start-date" class="form-control" value="${startDate}" ${existingCert ? 'disabled' : ''}>
                <input type="date" id="cert-end-date" class="form-control" value="${endDate}" ${existingCert ? 'disabled' : ''}>
              </div>
            </div>

            <div class="form-field" style="margin-bottom:14px;">
              <label class="field-label">${window.AtharTx("Certificate Language")}</label>
              <div style="display:flex; gap:16px; margin-top:4px;">
                <label style="display:flex; align-items:center; gap:6px; cursor:pointer; ${existingCert ? 'opacity:0.6;' : ''}">
                  <input type="radio" name="cert-lang" value="ar" ${certLang === 'ar' ? 'checked' : ''} ${existingCert ? 'disabled' : ''}> العربية
                </label>
                <label style="display:flex; align-items:center; gap:6px; cursor:pointer; ${existingCert ? 'opacity:0.6;' : ''}">
                  <input type="radio" name="cert-lang" value="en" ${certLang === 'en' ? 'checked' : ''} ${existingCert ? 'disabled' : ''}> ${window.AtharTx("English")}
                </label>
              </div>
            </div>

            <div style="padding:12px; background:var(--neutral-100); border-radius:var(--radius-md); margin-bottom:18px;">
              <div style="font-size:12px; color:var(--neutral-500);">
                ${t("kpi_total_hours")} ${existingCert ? '(server-computed)' : '(preview — server recomputes on save)'}
              </div>
              <div style="font-size:20px; font-weight:800; color:${hoursVal > 0 ? 'var(--success)' : 'var(--danger)'};"
                   class="num-ltr" id="cert-live-hours-display">${hoursDisplay} hours</div>
              ${hoursVal === 0 ? `
                <div style="font-size:11px; color:var(--danger); margin-top:2px;">
                  Warning: Volunteer has 0 approved hours in this range.
                </div>
              ` : ''}
            </div>

            <div style="display:flex; flex-direction:column; gap:10px;">
              ${!existingCert ? `
                ${canCreate ? `<button class="btn btn-secondary" id="btn-save-draft">${t("save_draft")}</button>` : ''}
                ${isSuper ? `<button class="btn btn-primary" id="btn-approve-issue">${ic("award", 14)} ${t("approve_and_issue")}</button>` : `
                  <div style="font-size:11px; color:var(--neutral-500); text-align:center;">
                    Only Super Admin can approve & issue official certificate numbers.
                  </div>
                `}
              ` : isDraft ? `
                ${isSuper ? `<button class="btn btn-primary" id="btn-approve-issue">${ic("award", 14)} ${t("approve_and_issue")}</button>` : `
                  <div style="font-size:11px; color:var(--neutral-500); text-align:center;">
                    This draft is awaiting Super Admin approval.
                  </div>
                `}
                ${isSuper || canCreate ? `<button class="btn btn-danger-outline btn-sm" id="btn-delete-draft">${window.AtharTx("Delete Draft")}</button>` : ''}
              ` : isIssued ? `
                <div class="badge badge-success" style="justify-content:center; padding:8px;">
                  Issued: ${escapeHtml(existingCert.certificate_no)}
                </div>
                ${isSuper ? `<button class="btn btn-danger-outline btn-sm" id="btn-delete-cert" style="margin-top:8px;">${ic("trash", 14)} ${t("delete")}</button>` : ''}
              ` : `
                <div class="badge badge-danger" style="justify-content:center; padding:8px;">
                  Revoked
                </div>
              `}
            </div>
          </div>

          <div class="cert-preview-column">
            <div class="card cert-preview-panel">
              <div class="cert-preview-toolbar">
                <div>
                  <h3 class="cert-preview-title">${App.currentLang === 'ar' ? 'معاينة الشهادة' : 'Certificate preview'}</h3>
                  <p class="cert-preview-sub">${App.currentLang === 'ar' ? 'اسحب الاسم أو الساعات أو رمز QR أو رقم الشهادة لتحديد مواضعها' : 'Drag the name, hours, QR, or certificate code to position them'}</p>
                </div>
                <label class="cert-png-toggle">
                  <input type="checkbox" id="toggle-png-template" ${App.certUsePngTemplate !== false ? 'checked' : ''}>
                  <span>${App.currentLang === 'ar' ? 'قالب PNG' : 'PNG template'}</span>
                </label>
              </div>

              <div id="png-template-preview" style="${App.certUsePngTemplate === false ? 'display:none;' : ''}">
                <div class="cert-png-stage">
                  <div class="cert-png-template" id="cert-png-preview">
                    <div class="cert-png-name" id="cert-png-name" style="top:${pngPos('name_top')}%; left:${pngPos('name_left')}%; font-size:${pngPos('name_font_size')}cqw;">${escapeHtml(vol ? (certLang === 'ar' ? (vol.full_name_ar || vol.full_name) : vol.full_name) : 'Volunteer Name')}</div>
                    <div class="cert-png-hours" id="cert-png-hours" style="top:${pngPos('hours_top')}%; left:${pngPos('hours_left')}%; font-size:${pngPos('hours_font_size')}cqw;">${hoursDisplay}</div>
                    <div class="cert-png-qr" id="cert-png-qr" style="top:${pngPos('qr_top')}%; left:${pngPos('qr_left')}%; width:${pngPos('qr_size')}cqw; height:${pngPos('qr_size')}cqw;">${qrSvg}</div>
                    <div class="cert-png-code" id="cert-png-code" style="top:${pngPos('code_top')}%; left:${pngPos('code_left')}%; font-size:${pngPos('code_font_size')}cqw;">${escapeHtml(codeDisplay)}</div>
                  </div>
                </div>
                <div class="cert-pos-actions">
                  <span class="cert-pos-hint">${App.currentLang === 'ar' ? 'اسحب النص مباشرة — الموضع يُحفظ تلقائياً' : 'Drag the text directly — position saves automatically'}</span>
                  <button type="button" class="btn btn-ghost btn-sm" id="btn-reset-cert-pos">${App.currentLang === 'ar' ? 'إعادة الضبط' : 'Reset position'}</button>
                </div>
                <details class="cert-pos-finetune">
                  <summary>${App.currentLang === 'ar' ? 'ضبط دقيق للموضع' : 'Fine-tune position'}</summary>
                  <div class="cert-pos-controls">
                    <div><label>${certLang === 'ar' ? 'اسم - أعلى %' : 'Name - top %'}</label><input type="range" min="2" max="98" step="0.5" value="${pngPos('name_top')}" id="pos-name-top"></div>
                    <div><label>${certLang === 'ar' ? 'اسم - يسار %' : 'Name - left %'}</label><input type="range" min="2" max="98" step="0.5" value="${pngPos('name_left')}" id="pos-name-left"></div>
                    <div><label>${certLang === 'ar' ? 'ساعات - أعلى %' : 'Hours - top %'}</label><input type="range" min="2" max="98" step="0.5" value="${pngPos('hours_top')}" id="pos-hours-top"></div>
                    <div><label>${certLang === 'ar' ? 'ساعات - يسار %' : 'Hours - left %'}</label><input type="range" min="2" max="98" step="0.5" value="${pngPos('hours_left')}" id="pos-hours-left"></div>
                    <div><label>${certLang === 'ar' ? 'QR - أعلى %' : 'QR - top %'}</label><input type="range" min="2" max="98" step="0.5" value="${pngPos('qr_top')}" id="pos-qr-top"></div>
                    <div><label>${certLang === 'ar' ? 'QR - يسار %' : 'QR - left %'}</label><input type="range" min="2" max="98" step="0.5" value="${pngPos('qr_left')}" id="pos-qr-left"></div>
                    <div><label>${certLang === 'ar' ? 'رقم الشهادة - أعلى %' : 'Code - top %'}</label><input type="range" min="2" max="98" step="0.5" value="${pngPos('code_top')}" id="pos-code-top"></div>
                    <div><label>${certLang === 'ar' ? 'رقم الشهادة - يسار %' : 'Code - left %'}</label><input type="range" min="2" max="98" step="0.5" value="${pngPos('code_left')}" id="pos-code-left"></div>
                  </div>
                  <div class="cert-pos-controls" style="margin-top:8px;">
                    <div><label>${certLang === 'ar' ? 'حجم اسم (vw)' : 'Name size (vw)'}</label><input type="range" min="2" max="8" step="0.1" value="${pngPos('name_font_size')}" id="pos-name-size"></div>
                    <div><label>${certLang === 'ar' ? 'حجم ساعات (vw)' : 'Hours size (vw)'}</label><input type="range" min="1" max="5" step="0.1" value="${pngPos('hours_font_size')}" id="pos-hours-size"></div>
                    <div><label>${certLang === 'ar' ? 'حجم QR (vw)' : 'QR size (vw)'}</label><input type="range" min="8" max="20" step="0.5" value="${pngPos('qr_size')}" id="pos-qr-size"></div>
                    <div><label>${certLang === 'ar' ? 'حجم رقم (vw)' : 'Code size (vw)'}</label><input type="range" min="0.8" max="3" step="0.1" value="${pngPos('code_font_size')}" id="pos-code-size"></div>
                  </div>
                </details>
              </div>

          <div id="printable-certificate-document" style="${App.certUsePngTemplate !== false ? 'display:none;' : ''}">
            <div class="cert-preview-card" dir="${certLang === 'ar' ? 'rtl' : 'ltr'}">
              <div class="cert-corner-ornament cert-corner-tl"></div>
              <div class="cert-corner-ornament cert-corner-tr"></div>
              <div class="cert-corner-ornament cert-corner-bl"></div>
              <div class="cert-corner-ornament cert-corner-br"></div>
              <div class="cert-header">
                <img src="assets/logo.svg" alt="Athar" class="cert-logo">
                <div class="cert-org-name">${escapeHtml(certLang === 'ar' ? state.settings.org_name_ar : state.settings.org_name_en)}</div>
                <h2 class="cert-title">${certLang === 'ar' ? 'شهادة شكر وتقدير للعمل التطوعي' : 'Certificate of Volunteer Service'}</h2>
              </div>
              <div class="cert-body">
                <p>${certLang === 'ar' ? 'تشهد أكاديمية أثر للعمل المجتمعي بأن المتطوع المتميز:' : 'This is to officially certify that:'}</p>
                <div class="cert-volunteer-name" id="cert-preview-name">
                  ${escapeHtml(vol ? (certLang === 'ar' ? (vol.full_name_ar || vol.full_name) : vol.full_name) : 'Volunteer Name')}
                </div>
                <p>
                  ${certLang === 'ar' ? `
                    قد أتم بنجاح وتفانٍ <span class="cert-highlight num-ltr" id="cert-preview-hours">${hoursDisplay}</span> ساعة من الخدمة التطوعية الفاعلة
                    خلال الفترة من <span class="num-ltr">${formatDate(startDate)}</span> إلى <span class="num-ltr">${formatDate(endDate)}</span>.
                  ` : `
                    has passionately and successfully completed <span class="cert-highlight num-ltr" id="cert-preview-hours">${hoursDisplay}</span> hours of distinguished volunteer service
                    from <span class="num-ltr">${formatDate(startDate)}</span> to <span class="num-ltr">${formatDate(endDate)}</span>.
                  `}
                </p>
                <p style="font-size:13px; color:var(--neutral-500); margin-top:12px;">
                  ${certLang === 'ar'
          ? 'تقديراً لعطائه وتفانيه في خدمة المجتمع، راجين له دوام التوفيق والتميز.'
          : 'In sincere recognition of exemplary commitment and inspiring contribution to our society.'}
                </p>
              </div>
              <div class="cert-footer">
                <div class="cert-sig-box">
                  <div class="cert-signature-line"></div>
                  <div class="cert-sig-name">${escapeHtml(certLang === 'ar' ? state.settings.signatory_name_ar : state.settings.signatory_name_en)}</div>
                  <div class="cert-sig-title">${escapeHtml(certLang === 'ar' ? state.settings.signatory_title_ar : state.settings.signatory_title_en)}</div>
                </div>
                <div class="cert-seal-box">
                  <div class="cert-seal-badge">ATHAR<br>OFFICIAL<br>SEAL</div>
                </div>
                <div class="cert-qr-box">
                  <div id="cert-qr-container">${qrSvg}</div>
                  <div class="cert-no-label" id="cert-preview-no">${certNumber}</div>
                </div>
              </div>
            </div>
          </div>
            </div>
          </div>
        </div>
      `;

      wireEvents();
    }

    function wireEvents() {
      const volSelect = document.getElementById("cert-vol-select");
      const startInp = document.getElementById("cert-start-date");
      const endInp = document.getElementById("cert-end-date");

      if (volSelect && !volSelect.disabled) {
        volSelect.onchange = () => { targetVolId = volSelect.value; render(); };
      }
      if (startInp && !startInp.disabled) {
        startInp.onchange = () => { startDate = startInp.value; render(); };
      }
      if (endInp && !endInp.disabled) {
        endInp.onchange = () => { endDate = endInp.value; render(); };
      }

      container.querySelectorAll("input[name='cert-lang']").forEach(r => {
        if (r.disabled) return;
        r.onchange = () => { certLang = r.value; render(); };
      });

      // ---- Save Draft → API ----
      const saveDraftBtn = document.getElementById("btn-save-draft");
      if (saveDraftBtn) {
        saveDraftBtn.onclick = async () => {
          if (!targetVolId) { showToast("Please select a volunteer", "error"); return; }
          if (startDate > endDate) { showToast("Period start must be before end", "error"); return; }

          saveDraftBtn.disabled = true;
          const orig = saveDraftBtn.textContent;
          saveDraftBtn.textContent = "Saving…";

          try {
            const created = await window.AtharAPI.certificates.create({
              volunteerId: targetVolId,
              periodStart: startDate,
              periodEnd: endDate,
              language: certLang,
            });
            await window.AtharStore.refreshCertificates();
            showToast(`Draft saved (${created.total_hours} hours)`, "success");
            navigateTo("certificates");
          } catch (err) {
            if (err.code === "NO_APPROVED_HOURS") {
              showToast(t("error_no_hours"), "error");
            } else if (err.code === "VOLUNTEER_ARCHIVED") {
              showToast("This volunteer is archived.", "error");
            } else {
              showToast(err.message || "Failed to save draft", "error");
            }
            saveDraftBtn.disabled = false;
            saveDraftBtn.textContent = orig;
          }
        };
      }

      // ---- Approve & Issue → API ----
      const approveBtn = document.getElementById("btn-approve-issue");
      if (approveBtn) {
        approveBtn.onclick = async () => {
          approveBtn.disabled = true;
          const orig = approveBtn.innerHTML;
          approveBtn.innerHTML = "Issuing…";

          try {
            let certIdToApprove = existingCert ? existingCert.id : null;

            // If no draft exists yet, create one first
            if (!certIdToApprove) {
              if (!targetVolId) { showToast("Please select a volunteer", "error"); throw new Error("no-volunteer"); }
              const created = await window.AtharAPI.certificates.create({
                volunteerId: targetVolId,
                periodStart: startDate,
                periodEnd: endDate,
                language: certLang,
              });
              certIdToApprove = created.id;
            }

            // Approve → server allocates number + generates PDF
            const issued = await window.AtharAPI.certificates.approve(certIdToApprove);
            await window.AtharStore.refreshCertificates();

            window.AtharCore.celebrate();
            showToast(`${t("cert_issued_successfully")} (${issued.certificate_no})`, "success");
            navigateTo("certificates");
          } catch (err) {
            if (err.message === "no-volunteer") {
              approveBtn.disabled = false;
              approveBtn.innerHTML = orig;
              return;
            }
            if (err.code === "NO_APPROVED_HOURS") {
              showToast(t("error_no_hours"), "error");
            } else if (err.code === "ALREADY_ISSUED") {
              showToast("This certificate is already issued", "warning");
            } else if (err.code === "REVOKED") {
              showToast("Cannot re-issue a revoked certificate", "error");
            } else if (err.status === 403) {
              showToast("Only Super Admin can issue certificates.", "error");
            } else {
              showToast(err.message || "Failed to issue certificate", "error");
            }
            approveBtn.disabled = false;
            approveBtn.innerHTML = orig;
          }
        };
      }

      // ---- Delete Certificate (admin) ----
      const deleteCertBtn = document.getElementById("btn-delete-cert");
      if (deleteCertBtn) {
        deleteCertBtn.onclick = () => {
          window.AtharCore.showConfirmModal({
            title: t("confirm_destructive"),
            message: "Delete this certificate? This cannot be undone.",
            confirmText: t("delete"),
            onConfirm: async () => {
              try {
                await window.AtharAPI.certificates.delete(existingCert.id);
                await window.AtharStore.refreshCertificates();
                showToast("Certificate deleted", "warning");
                navigateTo("certificates");
              } catch (err) {
                showToast(err.message || "Delete failed", "error");
              }
            },
          });
        };
      }
      const deleteBtn = document.getElementById("btn-delete-draft");
      if (deleteBtn) {
        deleteBtn.onclick = () => {
          window.AtharCore.showConfirmModal({
            title: t("confirm_destructive"),
            message: "Delete this draft certificate? This cannot be undone.",
            confirmText: t("delete"),
            onConfirm: async () => {
              try {
                await window.AtharAPI.certificates.delete(existingCert.id);
                await window.AtharStore.refreshCertificates();
                showToast("Draft deleted", "warning");
                navigateTo("certificates");
              } catch (err) {
                if (err.code === "NOT_DRAFT") {
                  showToast("Only drafts can be deleted.", "error");
                } else {
                  showToast(err.message || "Delete failed", "error");
                }
              }
            },
          });
        };
      }

      // ---- PDF actions (issued certs only) ----
      const openPdfBtn = document.getElementById("btn-open-pdf");
      if (openPdfBtn) {
        openPdfBtn.onclick = async () => {
          openPdfBtn.disabled = true;
          const orig = openPdfBtn.innerHTML;
          openPdfBtn.innerHTML = "Opening…";
          try {
            await window.AtharAPI.certificates.openPdfInNewTab(existingCert.id);
          } catch (err) {
            showToast(err.message || "Failed to open PDF", "error");
          } finally {
            openPdfBtn.disabled = false;
            openPdfBtn.innerHTML = orig;
          }
        };
      }

      const downloadPdfBtn = document.getElementById("btn-download-pdf");
      if (downloadPdfBtn) {
        downloadPdfBtn.onclick = async () => {
          downloadPdfBtn.disabled = true;
          const orig = downloadPdfBtn.innerHTML;
          downloadPdfBtn.innerHTML = "Downloading…";
          try {
            const blob = await window.AtharAPI.certificates.downloadPdfBlob(existingCert.id);
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `${escapeHtml(existingCert.certificate_no || "certificate")}.pdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          } catch (err) {
            showToast(err.message || "Download failed", "error");
          } finally {
            downloadPdfBtn.disabled = false;
            downloadPdfBtn.innerHTML = orig;
          }
        };
      }

      // ---- Print preview (drafts / no cert yet) ----
      const previewPrintBtn = document.getElementById("btn-preview-print");
      if (previewPrintBtn) {
        previewPrintBtn.onclick = () => {
          if (App.certUsePngTemplate !== false) {
            const pngBtn = document.getElementById("btn-print-png");
            if (pngBtn) { pngBtn.click(); return; }
          }
          window.ExportUtil.printElement("printable-certificate-document", "Certificate Preview");
        };
      }

      // ---- Print using PNG template ----
      const pngPrintBtn = document.getElementById("btn-print-png");
      if (pngPrintBtn) {
        pngPrintBtn.onclick = () => {
          const currentVol = state.volunteers.find(v => v.id === targetVolId);
          const printHoursRaw = existingCert ? existingCert.total_hours : computeApprovedHours(targetVolId, startDate, endDate);
          const printHours = Number.isFinite(Number(printHoursRaw)) ? Number(Number(printHoursRaw).toFixed(2)) : printHoursRaw;
          const volName = (certLang === 'ar' ? (currentVol?.full_name_ar || currentVol?.full_name) : currentVol?.full_name) || '';
          const qrSvg = getQrSvg();
          const codeDisplay = getCodeDisplay();
          const pngUrl = new URL("assets/Certificate.png", window.location.href).href;
          const w = window.open("", "_blank");
          if (!w) return;
          w.document.write(`<!DOCTYPE html><html dir="${certLang === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${window.AtharTx("Certificate")}</title>
          <link rel="preconnect" href="https://fonts.googleapis.com">
          <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
          <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@700;800&family=Amiri:wght@400;700&family=Inter:wght@400;600;700&family=Tajawal:wght@400;500;700&display=swap" rel="stylesheet">
          <style>
            
            @page { size: A4 landscape; margin: 0; }
            html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #fff; }
            .cert { position: relative; width: 100vw; aspect-ratio: 2000 / 1414; background: url('${pngUrl}') center/100% 100% no-repeat; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .name { position: absolute; top: ${pngPos('name_top')}%; left: ${pngPos('name_left')}%; transform: translate(-50%, -50%); font-family: 'Amiri','Cairo',serif; font-size: ${pngPos('name_font_size')}vw; font-weight: 800; color: #14213D; text-align: center; white-space: nowrap; }
            .hours { position: absolute; top: ${pngPos('hours_top')}%; left: ${pngPos('hours_left')}%; transform: translate(-50%, -50%); font-family: 'Amiri','Cairo',serif; font-size: ${pngPos('hours_font_size')}vw; font-weight: 700; color: #14213D; text-align: center; white-space: nowrap; }
            .qr { position: absolute; top: ${pngPos('qr_top')}%; left: ${pngPos('qr_left')}%; width: ${pngPos('qr_size')}vw; height: ${pngPos('qr_size')}vw; transform: translate(-50%, -50%); background: #fff; padding: 0.9vw; box-sizing: border-box; border-radius: 4px; }
            .qr svg { width: 100%; height: 100%; display: block; }
            .code { position: absolute; top: ${pngPos('code_top')}%; left: ${pngPos('code_left')}%; transform: translate(-50%, -50%); font-family: 'Inter',monospace; font-size: ${pngPos('code_font_size')}vw; font-weight: 700; letter-spacing: .08em; color: #14213D; direction: ltr; text-align: center; white-space: nowrap; }
          </style></head><body><div class="cert"><div class="name">${escapeHtml(volName)}</div><div class="hours">${printHours}</div><div class="qr">${qrSvg}</div><div class="code">${escapeHtml(codeDisplay)}</div></div><script>
            var img = new Image();
            var printed = false;
            var go = function () {
              if (printed) return;
              printed = true;
              setTimeout(function () { window.print(); }, 250);
            };
            img.onload = function () {
              if (document.fonts && document.fonts.ready) { document.fonts.ready.then(go); } else { go(); }
            };
            img.onerror = go;
            img.src = '${pngUrl}';
            setTimeout(go, 1500);
          </script></body></html>`);
          w.document.close();
        };
      }

      // ---- PNG template toggle + position sliders ----
      const togglePng = document.getElementById("toggle-png-template");
      if (togglePng) {
        togglePng.onchange = () => {
          App.certUsePngTemplate = togglePng.checked;
          const pngPrev = document.getElementById("png-template-preview");
          const stdPrev = document.getElementById("printable-certificate-document");
          const stdPrintBtn = document.getElementById("btn-preview-print");
          if (pngPrev) pngPrev.style.display = togglePng.checked ? "" : "none";
          if (stdPrev) stdPrev.style.display = togglePng.checked ? "none" : "";
          if (stdPrintBtn) stdPrintBtn.style.display = togglePng.checked ? "none" : "";
        };
      }
      const bindPos = (id, key, targetId, prop) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.oninput = () => {
          localStorage.setItem("cert_png_v2_" + key, el.value);
          const target = document.getElementById(targetId);
          if (target) target.style[prop] = el.value + "%";
        };
      };
      bindPos("pos-name-top", "name_top", "cert-png-name", "top");
      bindPos("pos-name-left", "name_left", "cert-png-name", "left");
      bindPos("pos-hours-top", "hours_top", "cert-png-hours", "top");
      bindPos("pos-hours-left", "hours_left", "cert-png-hours", "left");
      bindPos("pos-qr-top", "qr_top", "cert-png-qr", "top");
      bindPos("pos-qr-left", "qr_left", "cert-png-qr", "left");
      bindPos("pos-code-top", "code_top", "cert-png-code", "top");
      bindPos("pos-code-left", "code_left", "cert-png-code", "left");

      const bindSize = (id, key, targetId) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.oninput = () => {
          localStorage.setItem("cert_png_v2_" + key, el.value);
          const target = document.getElementById(targetId);
          if (target) target.style.fontSize = el.value + "cqw";
        };
      };
      bindSize("pos-name-size", "name_font_size", "cert-png-name");
      bindSize("pos-hours-size", "hours_font_size", "cert-png-hours");
      bindSize("pos-code-size", "code_font_size", "cert-png-code");
      const qrSizeEl = document.getElementById("pos-qr-size");
      if (qrSizeEl) {
        qrSizeEl.oninput = () => {
          localStorage.setItem("cert_png_v2_qr_size", qrSizeEl.value);
          const t = document.getElementById("cert-png-qr");
          if (t) { t.style.width = qrSizeEl.value + "cqw"; t.style.height = qrSizeEl.value + "cqw"; }
        };
      }

      // ---- Reset positions ----
      const resetPosBtn = document.getElementById("btn-reset-cert-pos");
      if (resetPosBtn) {
        resetPosBtn.onclick = () => {
          const map = {
            name_top: ["cert-png-name", "top", "pos-name-top"],
            name_left: ["cert-png-name", "left", "pos-name-left"],
            hours_top: ["cert-png-hours", "top", "pos-hours-top"],
            hours_left: ["cert-png-hours", "left", "pos-hours-left"],
            qr_top: ["cert-png-qr", "top", "pos-qr-top"],
            qr_left: ["cert-png-qr", "left", "pos-qr-left"],
            code_top: ["cert-png-code", "top", "pos-code-top"],
            code_left: ["cert-png-code", "left", "pos-code-left"],
          };
          Object.entries(map).forEach(([key, [targetId, prop, sliderId]]) => {
            localStorage.removeItem("cert_png_v2_" + key);
            const target = document.getElementById(targetId);
            const slider = document.getElementById(sliderId);
            if (target) target.style[prop] = PNG_POS_DEFAULTS[key] + "%";
            if (slider) slider.value = PNG_POS_DEFAULTS[key];
          });
          // reset font sizes / qr size
          ["name_font_size","hours_font_size","code_font_size","qr_size"].forEach((key) => {
            localStorage.removeItem("cert_png_v2_" + key);
            const slider = document.getElementById("pos-" + key.replace("_font_size","-size").replace("qr_size","qr-size").replace("name_size","name-size").replace("hours_size","hours-size").replace("code_size","code-size"));
          });
          const nameEl = document.getElementById("cert-png-name");
          const hoursEl = document.getElementById("cert-png-hours");
          const codeEl = document.getElementById("cert-png-code");
          const qrEl = document.getElementById("cert-png-qr");
          if (nameEl) nameEl.style.fontSize = PNG_POS_DEFAULTS.name_font_size + "cqw";
          if (hoursEl) hoursEl.style.fontSize = PNG_POS_DEFAULTS.hours_font_size + "cqw";
          if (codeEl) codeEl.style.fontSize = PNG_POS_DEFAULTS.code_font_size + "cqw";
          if (qrEl) { qrEl.style.width = PNG_POS_DEFAULTS.qr_size + "cqw"; qrEl.style.height = PNG_POS_DEFAULTS.qr_size + "cqw"; }
          ["pos-name-size","pos-hours-size","pos-code-size","pos-qr-size"].forEach((id, i) => {
            const el = document.getElementById(id);
            const keys = ["name_font_size","hours_font_size","code_font_size","qr_size"];
            if (el) el.value = PNG_POS_DEFAULTS[keys[i]];
          });
        };
      }
      // ---- Drag-and-drop positioning ----
      const makeDraggable = (el, topKey, leftKey, topSliderId, leftSliderId) => {
        if (!el) return;
        el.style.cursor = "grab";
        el.style.userSelect = "none";
        let dragging = false;
        const onDown = (e) => {
          if (e.button !== undefined && e.button !== 0) return;
          dragging = true;
          el.classList.add("is-dragging");
          el.style.cursor = "grabbing";
          try { el.setPointerCapture(e.pointerId); } catch (_) {}
          e.preventDefault();
        };
        const onMove = (e) => {
          if (!dragging) return;
          const rect = el.parentElement.getBoundingClientRect();
          const x = ((e.clientX - rect.left) / rect.width) * 100;
          const y = ((e.clientY - rect.top) / rect.height) * 100;
          const clampedX = Math.max(2, Math.min(98, x));
          const clampedY = Math.max(2, Math.min(98, y));
          el.style.left = clampedX + "%";
          el.style.top = clampedY + "%";
          const topSlider = document.getElementById(topSliderId);
          const leftSlider = document.getElementById(leftSliderId);
          if (topSlider) topSlider.value = Math.round(clampedY);
          if (leftSlider) leftSlider.value = Math.round(clampedX);
        };
        const onUp = () => {
          if (!dragging) return;
          dragging = false;
          el.classList.remove("is-dragging");
          el.style.cursor = "grab";
          localStorage.setItem("cert_png_v2_" + topKey, Math.round(parseFloat(el.style.top)));
          localStorage.setItem("cert_png_v2_" + leftKey, Math.round(parseFloat(el.style.left)));
        };
        el.addEventListener("pointerdown", onDown);
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
      };
      makeDraggable(document.getElementById("cert-png-name"), "name_top", "name_left", "pos-name-top", "pos-name-left");
      makeDraggable(document.getElementById("cert-png-hours"), "hours_top", "hours_left", "pos-hours-top", "pos-hours-left");
      makeDraggable(document.getElementById("cert-png-qr"), "qr_top", "qr_left", "pos-qr-top", "pos-qr-left");
      makeDraggable(document.getElementById("cert-png-code"), "code_top", "code_left", "pos-code-top", "pos-code-left");

    }

    render();
  }

  // =========================================================================
  // Public Verification — reads from the public API so it also works for
  // anonymous visitors (certificate QR scans / shared links).
  // =========================================================================
  function verifyEsc(v) {
    return window.AtharCore.escapeHtml(String(v == null ? "" : v));
  }

  function verifyCertName(cert) {
    const ar = App.currentLang === "ar";
    const vol = cert.volunteer || {};
    const name = ar ? (vol.fullNameAr || vol.fullName) : (vol.fullName || vol.fullNameAr);
    return name || t("verify_unknown");
  }

  function verifyCommitteeName(cert) {
    const ar = App.currentLang === "ar";
    const c = cert.committee;
    if (!c) return t("verify_unknown");
    return (ar ? (c.nameAr || c.nameEn) : (c.nameEn || c.nameAr)) || t("verify_unknown");
  }

  function verifyResultHtml(result) {
    const phase = (result && result.phase) || "idle";

    if (phase === "loading") {
      return `
        <div class="card" style="text-align:center; padding:36px;">
          <div class="skeleton-row" style="width:56%; margin:0 auto 10px;"></div>
          <div class="skeleton-row" style="width:36%; margin:0 auto 14px;"></div>
          <p style="color:var(--neutral-500); font-size:13px;">${t("verify_loading")}</p>
        </div>`;
    }

    if (phase === "idle") {
      return `
        <div class="card" style="text-align:center; padding:36px;">
          <div style="color:var(--neutral-400); margin-bottom:10px;">${ic("shield", 40, { strokeWidth: 1.5 })}</div>
          <p style="color:var(--neutral-500);">${t("verify_intro")}</p>
        </div>`;
    }

    if (phase === "not_found") {
      return `
        <div class="card" style="border:2px solid var(--danger); text-align:center; padding:32px;">
          <div style="color:var(--danger); margin-bottom:8px;">${ic("alert", 42, { strokeWidth: 1.5 })}</div>
          <h3 style="color:var(--danger); font-size:16px; margin-bottom:6px;">${t("verify_not_found")}</h3>
          <p style="color:var(--neutral-600); font-size:13px;">${t("verify_not_found_desc").replace("{no}", verifyEsc(result.no))}</p>
        </div>`;
    }

    if (phase === "error") {
      return `
        <div class="card" style="border:2px solid var(--warning); text-align:center; padding:32px;">
          <div style="color:var(--warning); margin-bottom:8px;">${ic("alert", 42, { strokeWidth: 1.5 })}</div>
          <h3 style="color:var(--warning); font-size:16px; margin-bottom:6px;">${t("verify_error_title")}</h3>
          <p style="color:var(--neutral-600); font-size:13px;">${t("verify_error_desc")}</p>
        </div>`;
    }

    const cert = result.cert;
    const valid = cert.status === "issued";
    const color = valid ? "var(--success)" : "var(--danger)";
    return `
      <div class="card" style="border:2px solid ${color};">
        <div style="display:flex; align-items:center; gap:16px; margin-bottom:20px; padding-bottom:16px; border-bottom:1px solid var(--neutral-300);">
          <div style="color:${color};">
            ${ic(valid ? "check_circle" : "x_circle", 44, { strokeWidth: 1.5 })}
          </div>
          <div>
            <h3 style="font-size:18px; font-weight:800; color:${color};">
              ${valid ? t("verify_status_valid") : t("verify_status_revoked")}
            </h3>
            <div style="font-family:var(--font-mono); font-weight:700; color:var(--neutral-600);" dir="ltr">${verifyEsc(cert.certificateNo)}</div>
          </div>
        </div>
        <div class="verify-grid">
          <div>
            <span style="font-size:12px; color:var(--neutral-500);">${t("volunteer_name")}</span>
            <div style="font-weight:700; font-size:16px;">${verifyEsc(verifyCertName(cert))}</div>
          </div>
          <div>
            <span style="font-size:12px; color:var(--neutral-500);">${t("committee")}</span>
            <div style="font-weight:700; font-size:16px;">${verifyEsc(verifyCommitteeName(cert))}</div>
          </div>
          <div>
            <span style="font-size:12px; color:var(--neutral-500);">${t("kpi_total_hours")}</span>
            <div style="font-weight:700; font-size:16px; color:var(--primary);">${verifyEsc(cert.totalHours)} ${t("verify_hours_suffix")}</div>
          </div>
          <div>
            <span style="font-size:12px; color:var(--neutral-500);">${t("issue_date")}</span>
            <div style="font-weight:700; font-size:16px;">${verifyEsc(cert.issueDate)}</div>
          </div>
        </div>
        ${valid ? `
          <div class="alert-soft alert-success-soft" style="padding:14px; border-radius:var(--radius-md); font-size:13px;">
            ${t("verify_authenticated")}
          </div>
        ` : `
          <div class="alert-soft alert-warning-soft" style="padding:14px; border-radius:var(--radius-md);">
            <div style="font-weight:700; margin-bottom:4px;">${t("verify_revocation_record")}</div>
            <div style="font-size:13px;">${verifyEsc(cert.revokedReason || t("verify_revoked_default"))}</div>
          </div>
        `}
      </div>`;
  }

  async function lookupCertificate(certNo) {
    try {
      const cert = await window.AtharAPI.certificates.verify(certNo);
      return { phase: "found", cert: cert };
    } catch (err) {
      if (err && err.status === 404) return { phase: "not_found", no: certNo };
      return { phase: "error", no: certNo };
    }
  }

  function verifySearchFormHtml(queryNo) {
    return `
      <form id="verify-search-form" class="verify-search-form" autocomplete="off">
        <input type="text" id="verify-search-input" class="form-control verify-search-input"
          placeholder="${t("verify_search_placeholder")}" value="${verifyEsc(queryNo)}" dir="ltr" spellcheck="false">
        <button class="btn btn-primary" type="submit">${t("verify_now")}</button>
      </form>`;
  }

  function bindVerifyForm(root, run) {
    const form = root.querySelector("#verify-search-form");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const input = root.querySelector("#verify-search-input");
      const no = input ? (input.value || "").trim() : "";
      if (no) run(no);
    });
  }

  function loadVerifyResult(no, resultEl) {
    if (resultEl) resultEl.innerHTML = verifyResultHtml({ phase: "loading" });
    lookupCertificate(no).then(function (res) {
      if (resultEl && resultEl.isConnected) resultEl.innerHTML = verifyResultHtml(res);
    });
  }

  function renderPublicVerify(container, certNoParam) {
    const queryNo = String(certNoParam || App.verifyLookupNo || "").trim();

    container.innerHTML = `
      <div class="public-verify-wrap" style="max-width: 680px; margin: 20px auto;">
        <div class="view-header" style="justify-content:center; text-align:center;">
          <div>
            <h1 class="view-title" style="justify-content:center;">${ic("shield", 24)} ${t("verify_page_title")}</h1>
            <p class="view-subtitle">${t("verify_subtitle")}</p>
          </div>
        </div>

        <div class="card" style="margin-bottom:24px;">
          ${verifySearchFormHtml(queryNo)}
        </div>

        <div id="verify-result">${verifyResultHtml(queryNo ? { phase: "loading" } : { phase: "idle" })}</div>
      </div>
    `;

    bindVerifyForm(container, function (no) {
      App.verifyLookupNo = no;
      try { window.history.replaceState(null, "", `#public-verify/${encodeURIComponent(no)}`); } catch (e) { }
      loadVerifyResult(no, document.getElementById("verify-result"));
    });

    if (queryNo) loadVerifyResult(queryNo, document.getElementById("verify-result"));
  }

  // Standalone shell for anonymous visitors arriving from a QR scan or link.
  function showPublicVerifyStandalone(certNo) {
    let screen = document.getElementById("public-verify-screen");
    if (!screen) {
      screen = document.createElement("div");
      screen.id = "public-verify-screen";
      screen.className = "public-verify-screen";
      document.body.appendChild(screen);
    }

    const queryNo = String(certNo || "").trim();

    screen.innerHTML = `
      <header class="pv-topbar">
        <div class="pv-brand">
          <img src="assets/logo.svg" alt="Athar" class="pv-logo">
          <span>${t("app_name")}</span>
        </div>
        <button type="button" id="pv-theme-btn" class="lang-toggle-btn theme-toggle-btn"
          title="${t("verify_theme_toggle")}" aria-label="Toggle theme">
          <svg class="theme-icon theme-icon-moon" width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path>
          </svg>
          <svg class="theme-icon theme-icon-sun" width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="4"></circle>
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l1.41 1.41"></path>
          </svg>
        </button>
      </header>
      <main class="pv-main">
        <div class="pv-card">
          <div class="pv-head">
            <div class="pv-head-icon">${ic("shield", 28)}</div>
            <h1>${t("verify_page_title")}</h1>
            <p>${t("verify_subtitle")}</p>
          </div>
          ${verifySearchFormHtml(queryNo)}
          <div id="verify-result" style="margin-top:18px;">${verifyResultHtml(queryNo ? { phase: "loading" } : { phase: "idle" })}</div>
        </div>
        <div class="pv-links">
          <a href="#" id="pv-login-link">${t("verify_login_link")}</a>
          <span class="pv-dot">&bull;</span>
          <a href="apply.html">${t("verify_apply_link")}</a>
        </div>
      </main>
    `;

    const themeBtn = document.getElementById("pv-theme-btn");
    if (themeBtn) themeBtn.onclick = function () { window.AtharCore.toggleTheme(); };

    const loginLink = document.getElementById("pv-login-link");
    if (loginLink) loginLink.onclick = function (e) {
      e.preventDefault();
      try { window.history.replaceState(null, "", window.location.pathname + window.location.search); } catch (err) { }
      const s = document.getElementById("public-verify-screen");
      if (s) s.remove();
      if (window.AtharAuth) window.AtharAuth.showLoginScreen();
    };

    bindVerifyForm(screen, function (no) {
      try { window.history.replaceState(null, "", `#public-verify/${encodeURIComponent(no)}`); } catch (e) { }
      loadVerifyResult(no, document.getElementById("verify-result"));
    });

    if (queryNo) loadVerifyResult(queryNo, document.getElementById("verify-result"));
  }

  window.AtharViews.certificates = (c, p) => renderCertificatesList(c);
  window.AtharViews.generateCertificate = (c, p) => renderGenerateCertificate(c, p.id, p.sub);
  window.AtharViews.publicVerify = (c, p) => renderPublicVerify(c, p.id);
  window.AtharViews.showPublicVerifyStandalone = (certNo) => showPublicVerifyStandalone(certNo);
})();