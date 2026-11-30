/**
 * Paired committees (men / women).
 * Each function of the academy exists as two committees, e.g.
 * "التنظيم والعمليات — رجال" and "التنظيم والعمليات — نساء". They stay separate
 * in the data; this module lets the admin work with them as one:
 *   - groups()            → [{ key, nameAr, nameEn, male, female }]
 *   - pairOf(id)          → the group that committee belongs to
 *   - forGender(id, g)    → the half that matches a volunteer's gender
 *   - optionsHtml(sel)    → one <option> per committee function (not per half)
 * Volunteer create / update / transfer calls are routed automatically: put a
 * woman in "التنظيم والعمليات" and she lands in the women's half, a man in the
 * men's half.
 */
window.AtharPairs = (function () {
  "use strict";

  const SUFFIX = /\s*[—\-–]\s*(Women|Men|Female|Male|نساء|رجال|بنات|شباب)\s*$/i;
  const base = (n) => String(n || "").replace(SUFFIX, "").trim();
  const st = () => (window.AtharStore ? window.AtharStore.getState() : { committees: [], volunteers: [] });
  const lang = () => (window.AtharCore ? window.AtharCore.App.currentLang : "ar");

  function groups(list) {
    const map = new Map();
    (list || st().committees || []).forEach((c) => {
      const nameEn = base(c.name_en);
      const nameAr = base(c.name_ar || c.name_en);
      const key = (nameEn + "|" + nameAr).toLowerCase();
      if (!map.has(key)) map.set(key, { key, nameEn, nameAr, male: null, female: null, other: [], items: [] });
      const g = map.get(key);
      g.items.push(c);
      if (c.gender === "male" && !g.male) g.male = c;
      else if (c.gender === "female" && !g.female) g.female = c;
      else g.other.push(c);
    });
    return Array.from(map.values());
  }

  function pairOf(committeeId) {
    if (!committeeId) return null;
    const all = st().committees || [];
    const c = all.find((x) => String(x.id) === String(committeeId));
    if (!c) return null;
    const active = all.filter((x) => x.status === c.status);
    return groups(active).find((g) => g.items.some((x) => String(x.id) === String(c.id))) || null;
  }

  function forGender(committeeId, gender) {
    if (!committeeId || (gender !== "male" && gender !== "female")) return committeeId;
    const g = pairOf(committeeId);
    if (!g) return committeeId;
    const half = g[gender];
    return half ? half.id : committeeId;
  }

  const groupName = (g) => (lang() === "ar" ? (g.nameAr || g.nameEn) : (g.nameEn || g.nameAr));

  // One option per committee function. The value is one half's id; the API
  // layer below swaps it for the half matching the volunteer's gender.
  function optionsHtml(selectedId, opts) {
    opts = opts || {};
    const esc = window.AtharCore.escapeHtml;
    const list = (st().committees || []).filter(opts.filter || ((c) => c.status === "active"));
    return groups(list).map((g) => {
      const halves = [g.male, g.female].concat(g.other).filter(Boolean);
      const sel = halves.some((h) => String(h.id) === String(selectedId));
      const value = (sel ? halves.find((h) => String(h.id) === String(selectedId)) : halves[0]).id;
      const tag = g.male && g.female ? "" : (g.male ? (lang() === "ar" ? " (رجال فقط)" : " (men only)") : g.female ? (lang() === "ar" ? " (نساء فقط)" : " (women only)") : "");
      return `<option value="${esc(value)}" ${sel ? "selected" : ""}>${esc(groupName(g))}${tag}</option>`;
    }).join("");
  }

  // ---- Route volunteer writes to the half matching their gender ----------
  function genderOf(volunteerId, payloadGender) {
    if (payloadGender === "male" || payloadGender === "female") return payloadGender;
    const v = (st().volunteers || []).find((x) => String(x.id) === String(volunteerId));
    return v ? v.gender : null;
  }

  function install() {
    const api = window.AtharAPI && window.AtharAPI.volunteers;
    if (!api || api.__paired) return;
    const create = api.create, update = api.update, transfer = api.transfer, bulkTransfer = api.bulkTransfer;
    api.create = (p) => {
      if (p && p.committeeId) p = Object.assign({}, p, { committeeId: forGender(p.committeeId, p.gender) });
      return create(p);
    };
    api.update = (id, p) => {
      if (p && p.committeeId) p = Object.assign({}, p, { committeeId: forGender(p.committeeId, genderOf(id, p.gender)) });
      return update(id, p);
    };
    api.transfer = (id, toCommitteeId, reason) => transfer(id, forGender(toCommitteeId, genderOf(id)), reason);
    api.bulkTransfer = async (ids, toCommitteeId, reason) => {
      // Split the selection by gender so each person lands in their own half.
      const buckets = new Map();
      (ids || []).forEach((id) => {
        const target = forGender(toCommitteeId, genderOf(id));
        if (!buckets.has(target)) buckets.set(target, []);
        buckets.get(target).push(id);
      });
      const total = { transferred: 0, failed: 0 };
      let last = null;
      for (const [target, list] of buckets) {
        last = await bulkTransfer(list, target, reason);
        total.transferred += Number((last && last.transferred) || 0);
        total.failed += Number((last && last.failed) || 0);
      }
      return Object.assign({}, last || {}, total);
    };
    api.__paired = true;
  }
  install();

  return { groups, pairOf, forGender, optionsHtml, groupName, base, install };
})();
