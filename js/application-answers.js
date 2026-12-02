/**
 * Read a volunteer's application answers and lay them out in clear sections.
 * window.AtharAnswers = { collect(v), html(v) }
 *
 * Sources, in order: a structured answers object if the server returns one
 * (application / applicationAnswers / answers), fields on the volunteer
 * itself, then "Label: value" lines in the volunteer's notes. Anything that
 * matches no known question is still shown under «أخرى» so nothing is lost.
 */
window.AtharAnswers = (function () {
  "use strict";

  const L = (ar, en) => ((window.AtharCore && window.AtharCore.App.currentLang === "en") ? en : ar);
  const esc = (s) => window.AtharCore.escapeHtml(s);

  const SECTIONS = [
    { id: "personal", ar: "المعلومات الشخصية", en: "Personal information", icon: "user" },
    { id: "education", ar: "التعليم", en: "Education", icon: "award" },
    { id: "experience", ar: "الخبرة والمهارات", en: "Experience & skills", icon: "sparkles" },
    { id: "commitment", ar: "الالتزام والتوفر", en: "Commitment & availability", icon: "calendar" },
    { id: "notes", ar: "الاقتراحات والملاحظات", en: "Suggestions & comments", icon: "message_circle" },
    { id: "pledge", ar: "الإقرار والموافقة", en: "Declaration", icon: "check_circle" },
    { id: "other", ar: "أخرى", en: "Other", icon: "note" },
  ];

  // key → [section, Arabic label, English label, words that identify it in free text]
  const FIELDS = {
    dob: ["personal", "تاريخ الميلاد", "Date of birth", ["dob", "date of birth", "birth", "تاريخ الميلاد", "الميلاد"]],
    age: ["personal", "العمر", "Age", ["age", "العمر"]],
    gender: ["personal", "الجنس", "Gender", ["gender", "الجنس"]],
    nationality: ["personal", "الجنسية", "Nationality", ["nationality", "الجنسية"]],
    placeOfResidence: ["personal", "مكان الإقامة", "Place of residence", ["placeofresidence", "residence", "الإقامة", "السكن"]],
    phone: ["personal", "الجوال", "Phone", ["phone", "الهاتف", "الجوال"]],
    email: ["personal", "البريد الإلكتروني", "Email", ["email", "البريد"]],
    educationalLevel: ["education", "المستوى التعليمي", "Educational level", ["educationallevel", "studylevel", "education level", "المستوى التعليمي", "المستوى الدراسي"]],
    educationalLevelOther: ["education", "المستوى التعليمي (أخرى)", "Educational level (other)", ["educationallevelother"]],
    fieldOfStudy: ["education", "التخصص", "Field of study", ["fieldofstudy", "field of study", "major", "التخصص"]],
    educationalInstitution: ["education", "الجهة التعليمية", "Institution", ["educationalinstitution", "institution", "university", "الجهة التعليمية", "الجامعة"]],
    volunteeredBefore: ["experience", "تطوّع سابقاً؟", "Volunteered before?", ["volunteeredbefore", "volunteered before", "تطوع سابق", "سبق لك التطوع"]],
    volunteeredOrgs: ["experience", "الجهات التي تطوّع فيها", "Organizations", ["volunteeredorgs", "organizations", "الجهات"]],
    skills: ["experience", "المهارات", "Skills", ["skills", "المهارات"]],
    skillsOther: ["experience", "مهارات أخرى", "Other skills", ["skillsother"]],
    preferredArea: ["experience", "المجال المفضّل", "Preferred area", ["preferredarea", "preferred area", "المجال المفضل", "المجال"]],
    preferredAreaOther: ["experience", "المجال المفضّل (أخرى)", "Preferred area (other)", ["preferredareaother"]],
    commitPreparation: ["commitment", "الالتزام بالحضور وفترة الإعداد", "Commits to programs & preparation", ["commitpreparation", "preparation", "فترة الإعداد", "الالتزام"]],
    commitPreparationOther: ["commitment", "تفاصيل الالتزام", "Commitment details", ["commitpreparationother"]],
    restrictions: ["commitment", "قيود أو التزامات تؤثر على الحضور", "Restrictions affecting attendance", ["restrictions", "القيود"]],
    restrictionsDetail: ["commitment", "تفاصيل القيود", "Restriction details", ["restrictionsdetail"]],
    transportation: ["commitment", "وسيلة مواصلات", "Has transportation", ["transportation", "transport", "المواصلات", "مواصلات"]],
    transportationOther: ["commitment", "تفاصيل المواصلات", "Transportation details", ["transportationother"]],
    suggestions: ["notes", "اقتراحات أو ملاحظات", "Suggestions or comments", ["suggestions", "comments", "الاقتراحات", "ملاحظات"]],
    pledge: ["pledge", "الشروط والأحكام", "Terms & conditions", ["pledge", "الإقرار", "terms"]],
    consent: ["pledge", "التعهد بصحة المعلومات", "Information is accurate", ["consent", "التعهد"]],
    termsVersion: ["pledge", "نسخة الشروط", "Terms version", ["termsversion"]],
  };
  const ORDER = Object.keys(FIELDS);

  const VALUE_AR = {
    yes: "نعم", no: "لا", other: "أخرى", agree: "موافق", true: "نعم", false: "لا",
    male: "ذكر", female: "أنثى",
    highschool: "ثانوي", diploma: "دبلوم", bachelor: "بكالوريوس", master: "ماجستير", phd: "دكتوراه",
    org: "التنظيم وإدارة الفعاليات", media: "الإعلام والتصوير", design: "التصميم", social: "إدارة وسائل التواصل",
    coordination: "التنسيق واستقبال الضيوف", teaching: "التدريس أو الإشراف التربوي", tech: "الدعم التقني",
    translation: "الترجمة", content: "كتابة المحتوى", eventcoord: "تنسيق الفعاليات والبرامج",
    events: "تنظيم الفعاليات والبرامج", supervision: "الإشراف على الطلاب", educational: "الأنشطة التعليمية أو القرآنية",
    hospitality: "الضيافة والخدمات اللوجستية", pr: "العلاقات العامة", any: "أي مجال حسب الحاجة",
  };
  const VALUE_EN = { yes: "Yes", no: "No", other: "Other", agree: "Agreed", true: "Yes", false: "No" };

  function showValue(v) {
    if (v === null || v === undefined || v === "") return "";
    if (Array.isArray(v)) return v.map(showValue).filter(Boolean).join("، ");
    const k = String(v).trim();
    const lk = k.toLowerCase();
    if (L("ar", "en") === "ar" && VALUE_AR[lk]) return VALUE_AR[lk];
    if (L("ar", "en") === "en" && VALUE_EN[lk]) return VALUE_EN[lk];
    return k;
  }

  const norm = (s) => String(s || "").toLowerCase().replace(/[\s_\-/:؟?()]/g, "");
  function keyForLabel(label) {
    const n = norm(label);
    if (FIELDS[label]) return label;
    for (const k of ORDER) if (norm(k) === n) return k;
    // longest matching hint wins so "restrictionsDetail" beats "restrictions"
    let best = null, bestLen = 0;
    for (const k of ORDER) {
      for (const w of FIELDS[k][3]) {
        const nw = norm(w);
        if (nw && n.includes(nw) && nw.length > bestLen) { best = k; bestLen = nw.length; }
      }
    }
    return best;
  }

  function fromObject(obj, out) {
    if (!obj || typeof obj !== "object") return;
    Object.keys(obj).forEach((k) => {
      if (k === "website") return;
      const key = keyForLabel(k) || k;
      if (out[key] === undefined || out[key] === "") out[key] = obj[k];
    });
  }

  // Pull out every {...} JSON object in the text (the server stores the form
  // answers as JSON inside the notes) and return the text that is left.
  function takeJson(text, out) {
    let rest = String(text || "");
    let guard = 0;
    while (guard++ < 10) {
      const start = rest.indexOf("{");
      if (start < 0) break;
      let depth = 0, end = -1, inStr = false, esc = false;
      for (let i = start; i < rest.length; i++) {
        const ch = rest[i];
        if (inStr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === '"') inStr = false; continue; }
        if (ch === '"') inStr = true;
        else if (ch === "{") depth++;
        else if (ch === "}") { depth--; if (depth === 0) { end = i; break; } }
      }
      if (end < 0) break;
      let obj = null;
      try { obj = JSON.parse(rest.slice(start, end + 1)); } catch (e) { obj = null; }
      if (!obj || typeof obj !== "object") break;
      fromObject(obj, out);
      // Drop the JSON and any short "Application:"-style label right before it.
      const before = rest.slice(0, start).replace(/[^\n]{0,40}[:：]\s*$/, "");
      rest = before + rest.slice(end + 1);
    }
    return rest;
  }

  function fromNotes(text, out, extra) {
    text = takeJson(text, out);
    String(text || "").split(/\r?\n/).forEach((line) => {
      const t = line.trim();
      if (!t) return;
      const m = t.match(/^[-•*]?\s*([^:：]{2,60})[:：]\s*(.*)$/);
      if (!m) { extra.push(t); return; }
      const key = keyForLabel(m[1]);
      if (key) { if (out[key] === undefined || out[key] === "") out[key] = m[2]; }
      else extra.push(t);
    });
  }

  function collect(v) {
    const out = {};
    const extra = [];
    const raw = v && (v._raw || {});
    fromObject(v && (v.application || v.application_answers), out);
    fromObject(raw.application, out);
    fromObject(raw.applicationAnswers, out);
    fromObject(raw.answers, out);
    // Plain fields on the volunteer record
    const direct = {
      dob: v && v.dob, gender: v && v.gender, nationality: v && v.nationality,
      educationalLevel: v && v.study_level, skills: v && v.skills,
      phone: v && (v.phone || v.whatsapp), email: v && v.email,
      age: raw.age, placeOfResidence: raw.placeOfResidence, fieldOfStudy: raw.fieldOfStudy,
      educationalInstitution: raw.educationalInstitution, preferredArea: raw.preferredArea,
    };
    Object.keys(direct).forEach((k) => { if ((out[k] === undefined || out[k] === "") && direct[k] != null && direct[k] !== "" && !(Array.isArray(direct[k]) && !direct[k].length)) out[k] = direct[k]; });
    fromNotes(v && v.notes, out, extra);
    if (out.dob && !out.age) {
      const d = new Date(String(out.dob).slice(0, 10));
      if (!isNaN(d)) { const now = new Date(); let a = now.getFullYear() - d.getFullYear(); if (now < new Date(now.getFullYear(), d.getMonth(), d.getDate())) a--; out.age = a; }
    }
    if (out.dob) out.dob = String(out.dob).slice(0, 10);
    return { values: out, extra };
  }

  function html(v, opts) {
    opts = opts || {};
    const ic = window.AtharCore.ic;
    const { values, extra } = collect(v);
    const skip = new Set(opts.skip || []);
    const bySec = {};
    Object.keys(values).forEach((k) => {
      if (skip.has(k)) return;
      const shown = showValue(values[k]);
      if (!shown) return;
      const f = FIELDS[k];
      const sec = f ? f[0] : "other";
      const label = f ? L(f[1], f[2]) : k;
      (bySec[sec] = bySec[sec] || []).push({ k, label, shown, order: f ? ORDER.indexOf(k) : 999 });
    });
    if (extra.length) (bySec.other = bySec.other || []).push({ k: "_extra", label: L("ملاحظات", "Notes"), shown: extra.join("\n"), order: 1000, long: true });
    const secs = SECTIONS.filter((s) => bySec[s.id] && bySec[s.id].length);
    if (!secs.length) return `<div class="ans-empty">${L("لا توجد إجابات محفوظة لهذا الطلب.", "No answers saved for this application.")}</div>`;
    const longKeys = new Set(["suggestions", "volunteeredOrgs", "restrictionsDetail", "skills", "_extra"]);
    return `<div class="ans-sections">${secs.map((s) => `
      <section class="ans-sec ans-${s.id}">
        <h4>${ic(s.icon, 14)} ${L(s.ar, s.en)}</h4>
        <dl>${bySec[s.id].sort((a, b) => a.order - b.order).map((r) => `
          <div class="ans-row ${longKeys.has(r.k) || r.long ? "is-long" : ""}">
            <dt>${esc(r.label)}</dt>
            <dd>${r.k === "skills" ? String(r.shown).split("، ").map((x) => `<span class="app-chip">${esc(x)}</span>`).join(" ") : esc(r.shown)}</dd>
          </div>`).join("")}</dl>
      </section>`).join("")}</div>`;
  }

  return { collect, html, showValue };
})();
