/**
 * View: one committee function with its two halves side by side.
 *   #committee-pair/<id of either half>
 * Right (in Arabic): men, with the men's leader. Left: women, with the
 * women's leader. Each half keeps its own page for detailed management.
 */
(function () {
  "use strict";

  const { App, t, ic, escapeHtml, hasPermission } = window.AtharCore;
  const L = (ar, en) => (App.currentLang === "ar" ? ar : en);
  const nameOf = (m) => (m ? (App.currentLang === "ar" ? (m.full_name_ar || m.fullNameAr || m.full_name || m.fullName) : (m.full_name || m.fullName || m.full_name_ar || m.fullNameAr)) : "") || "";

  function halfHtml(c, gender) {
    const isMen = gender === "male";
    const title = isMen ? L("الرجال", "Men") : L("النساء", "Women");
    if (!c) {
      return `<section class="pair-half pair-${gender} pair-empty">
        <header class="pair-half-head"><h2>${title}</h2></header>
        <div class="pair-none">${isMen ? L("لا توجد لجنة رجال لهذا القسم.", "No men's committee for this function.") : L("لا توجد لجنة نساء لهذا القسم.", "No women's committee for this function.")}</div>
      </section>`;
    }
    const state = window.AtharStore.getState();
    const members = state.volunteers
      .filter(v => String(v.committee_id) === String(c.id) && window.AtharStore.isMember(v))
      .map(v => ({ v, s: window.AtharStore.getVolunteerStats(v.id) || {} }))
      .sort((a, b) => (b.s.totalHours || 0) - (a.s.totalHours || 0));
    const leaderId = c.leader && c.leader.id;
    const coIds = new Set((c.co_leaders || []).map(x => x && x.id));
    const hours = state.volunteer_hours.filter(h => String(h.committee_id) === String(c.id) && h.status === "approved").reduce((a, h) => a + Number(h.hours || 0), 0);
    const leaderLabel = isMen ? L("رئيس اللجنة", "Committee lead") : L("رئيسة اللجنة", "Committee lead");

    return `<section class="pair-half pair-${gender}">
      <header class="pair-half-head">
        <h2>${title}</h2>
        <button type="button" class="btn btn-secondary btn-sm" data-open="${escapeHtml(c.id)}">${ic("eye", 13)} ${L("إدارة", "Manage")}</button>
      </header>
      <div class="pair-leader">
        <span class="pair-leader-icon">${ic("star", 15)}</span>
        <div>
          <span class="pair-leader-label">${leaderLabel}</span>
          <strong>${c.leader ? escapeHtml(nameOf(c.leader)) : `<em>${L("لم يُعيَّن بعد", "Not assigned yet")}</em>`}</strong>
          ${(c.co_leaders || []).length ? `<span class="pair-co">${L("المساعدون", "Co-leads")}: ${c.co_leaders.map(x => escapeHtml(nameOf(x))).join("، ")}</span>` : ""}
        </div>
      </div>
      <div class="pair-stats">
        <span><b class="num-ltr">${members.length}</b> ${L("عضو", "members")}</span>
        <span><b class="num-ltr">${Math.round(hours * 10) / 10}</b> ${L("ساعة معتمدة", "approved h")}</span>
      </div>
      <ul class="pair-members">
        ${members.length ? members.map(({ v, s }) => `
          <li data-vol="${escapeHtml(v.id)}" tabindex="0">
            <span class="pair-av">${escapeHtml(nameOf(v).charAt(0) || "?")}</span>
            <span class="pair-name">${escapeHtml(nameOf(v))}${v.id === leaderId ? ` <span class="badge badge-warning">${isMen ? L("رئيس", "Lead") : L("رئيسة", "Lead")}</span>` : coIds.has(v.id) ? ` <span class="badge badge-primary">${L("مساعد", "Co-lead")}</span>` : ""}</span>
            <span class="pair-hrs num-ltr">${s.totalHours || 0} h</span>
          </li>`).join("") : `<li class="pair-none">${L("لا يوجد أعضاء بعد.", "No members yet.")}</li>`}
      </ul>
    </section>`;
  }

  function renderPair(container, params) {
    const g = window.AtharPairs && window.AtharPairs.pairOf(params && params.id);
    if (!g) {
      container.innerHTML = `<div class="empty-state"><p>${L("اللجنة غير موجودة", "Committee not found")}</p></div>`;
      return;
    }
    const sample = g.male || g.female || g.items[0];
    const desc = sample ? (App.currentLang === "ar" ? (sample.description_ar || "") : (sample.description_en || "")) : "";
    container.innerHTML = `
      <div class="view-header">
        <div class="view-header-left">
          <div class="breadcrumb-trail">
            <span class="breadcrumb-item" onclick="window.AtharApp.navigateTo('committees')">${t("nav_committees")}</span>
            <span class="breadcrumb-separator">/</span>
            <span>${escapeHtml(window.AtharPairs.groupName(g))}</span>
          </div>
          <h1 class="view-title">${escapeHtml(window.AtharPairs.groupName(g))}</h1>
          ${desc ? `<p class="view-subtitle">${escapeHtml(desc)}</p>` : ""}
        </div>
        <div class="view-header-actions">
          ${hasPermission("volunteers", "create") ? `<button class="btn btn-primary" id="pair-add">${ic("user_plus", 15)} ${L("إضافة عضو", "Add member")}</button>` : ""}
        </div>
      </div>
      <p class="pair-hint">${ic("info", 13)} ${L("عند إضافة متطوع لهذه اللجنة يذهب تلقائياً إلى قسم الرجال أو النساء حسب جنسه.", "Volunteers added to this committee go to the men's or women's side automatically, by gender.")}</p>
      <div class="pair-grid">
        ${halfHtml(g.male, "male")}
        ${halfHtml(g.female, "female")}
      </div>`;

    container.querySelectorAll("[data-open]").forEach(b => {
      b.onclick = () => window.AtharCore.navigateTo("committee-detail", { id: b.getAttribute("data-open") });
    });
    container.querySelectorAll(".pair-members li[data-vol]").forEach(li => {
      const go = () => window.AtharCore.navigateTo("volunteer-profile", { id: li.getAttribute("data-vol") });
      li.onclick = go;
      li.onkeydown = (e) => { if (e.key === "Enter") go(); };
    });
    const add = document.getElementById("pair-add");
    if (add) add.onclick = () => {
      const m = window.AtharModals;
      if (m && m.openAddVolunteerSlideover) m.openAddVolunteerSlideover(null, (g.male || g.female).id);
    };
  }

  window.AtharViews.committeePair = renderPair;
})();
