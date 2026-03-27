/**
 * الأذكار — منطق مستقل عن الراديو (متغيرات وطلبات منفصلة).
 */
(function () {
  "use strict";

  var AZKAR_API =
    "https://raw.githubusercontent.com/nawafalqari/azkar-api/56df51279ab6eb86dc2f6202c7de26c8948331c1/azkar.json";

  /** بيانات الأذكار الخام من الـ API — لا تتداخل مع الراديو */
  var azkarRawJson = null;

  /** فهرس: اسم القسم → مصفوفة عناصر جاهزة مع id */
  var azkarByCategory = {};

  /** خريطة سريعة: id → عنصر */
  var azkarById = {};

  var categoryKeys = [];
  var currentCategory = null;

  var COUNTER_STORAGE_KEY = "azkarRecitationCounters";

  var els = {};

  function $(id) {
    return document.getElementById(id);
  }

  function parseRepeatCount(raw) {
    if (raw == null || raw === "") return 1;
    var n = parseInt(String(raw).replace(/[^\d]/g, ""), 10);
    if (isNaN(n) || n < 1) return 1;
    return n;
  }

  function makeStableId(category, index, content) {
    var slice = String(content).slice(0, 160);
    var s = category + "|" + index + "|" + slice;
    var h = 0;
    for (var i = 0; i < s.length; i++) {
      h = (h << 5) - h + s.charCodeAt(i);
      h |= 0;
    }
    return "azkar-" + Math.abs(h).toString(36) + "-" + index;
  }

  function flattenAzkarNodes(nodes, defaultCategory) {
    var out = [];
    function walk(node) {
      if (node == null) return;
      if (Array.isArray(node)) {
        for (var i = 0; i < node.length; i++) walk(node[i]);
      } else if (typeof node === "object") {
        var c = node.content;
        if (typeof c !== "string" || !String(c).trim()) return;
        if (node.category === "stop" || String(c).trim().toLowerCase() === "stop") return;
        out.push({
          category: node.category || defaultCategory,
          count: node.count,
          description: node.description,
          reference: node.reference,
          content: c,
        });
      }
    }
    walk(nodes);
    return out;
  }

  function buildCatalog(data) {
    azkarByCategory = {};
    azkarById = {};
    categoryKeys = Object.keys(data || {});

    for (var k = 0; k < categoryKeys.length; k++) {
      var catName = categoryKeys[k];
      var flat = flattenAzkarNodes(data[catName], catName);
      var list = [];
      for (var i = 0; i < flat.length; i++) {
        var item = flat[i];
        item.id = makeStableId(item.category, i, item.content);
        item._repeatTotal = parseRepeatCount(item.count);
        list.push(item);
        azkarById[item.id] = item;
      }
      azkarByCategory[catName] = list;
    }
  }

  function getCounterMap() {
    try {
      var raw = localStorage.getItem(COUNTER_STORAGE_KEY);
      if (!raw) return {};
      var o = JSON.parse(raw);
      return typeof o === "object" && o !== null ? o : {};
    } catch (e) {
      return {};
    }
  }

  function getRecited(id) {
    var m = getCounterMap();
    if (!m[id] || typeof m[id].recited !== "number") return 0;
    return m[id].recited;
  }

  function setRecited(id, n) {
    var m = getCounterMap();
    m[id] = { recited: n };
    localStorage.setItem(COUNTER_STORAGE_KEY, JSON.stringify(m));
  }

  function escapeHtml(s) {
    var div = document.createElement("div");
    div.textContent = s == null ? "" : String(s);
    return div.innerHTML;
  }

  function escapeAttr(s) {
    return String(s == null ? "" : s).replace(/"/g, "&quot;");
  }

  function ensureAzkarToast() {
    if ($("azkar-toast-container")) return;
    var wrap = document.createElement("div");
    wrap.id = "azkar-toast-container";
    wrap.className = "toast-container position-fixed bottom-0 start-50 translate-middle-x p-3";
    wrap.style.zIndex = "1100";
    wrap.innerHTML =
      '<div id="azkarToast" class="toast align-items-center text-bg-success border-0" role="status" aria-live="polite" aria-atomic="true">' +
      '<div class="d-flex">' +
      '<div class="toast-body">تم نسخ الذكر</div>' +
      "</div>" +
      "</div>";
    document.body.appendChild(wrap);
  }

  function showCopyToast() {
    ensureAzkarToast();
    var el = $("azkarToast");
    if (!el || typeof bootstrap === "undefined" || !bootstrap.Toast) return;
    var toast = bootstrap.Toast.getOrCreateInstance(el, { delay: 2200, autohide: true });
    toast.show();
  }

  function copyZekrText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(showCopyToast).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }

    function fallbackCopy() {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        showCopyToast();
      } catch (e) {}
      document.body.removeChild(ta);
    }
  }

  function getFilteredItemsForCurrentCategory() {
    if (!currentCategory || !azkarByCategory[currentCategory]) return [];
    var items = azkarByCategory[currentCategory];
    var q = (els.search && els.search.value) ? els.search.value.trim().toLowerCase() : "";
    if (!q) return items.slice();
    return items.filter(function (it) {
      var inContent = String(it.content).toLowerCase().indexOf(q) !== -1;
      var inDesc =
        it.description &&
        String(it.description)
          .toLowerCase()
          .indexOf(q) !== -1;
      return inContent || inDesc;
    });
  }

  function renderCategoryButtons() {
    if (!els.categoryButtons) return;
    els.categoryButtons.innerHTML = "";
    for (var i = 0; i < categoryKeys.length; i++) {
      var key = categoryKeys[i];
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className =
        "btn btn-outline-warning" + (key === currentCategory ? " active" : "");
      btn.textContent = key;
      btn.setAttribute("data-category", key);
      btn.addEventListener("click", function () {
        var cat = this.getAttribute("data-category");
        currentCategory = cat;
        var nodes = els.categoryButtons.querySelectorAll("button");
        for (var j = 0; j < nodes.length; j++) {
          nodes[j].classList.toggle("active", nodes[j].getAttribute("data-category") === cat);
        }
        renderAzkarCards();
      });
      els.categoryButtons.appendChild(btn);
    }
  }

  function buildCounterButtonHtml(item) {
    var total = item._repeatTotal;
    var recited = getRecited(item.id);
    var done = recited >= total;

    if (total <= 1) {
      if (done) {
        return (
          '<button type="button" class="btn btn-success btn-sm azkar-counter-btn is-done" disabled>تم الانتهاء من الذكر</button>' +
          '<div class="azkar-done-msg">تم الانتهاء من الذكر</div>'
        );
      }
      return (
        '<button type="button" class="btn btn-outline-warning btn-sm azkar-counter-btn" data-azkar-counter="' +
        escapeAttr(item.id) +
        '">تم 1 / 1</button>'
      );
    }

    if (done) {
      return (
        '<button type="button" class="btn btn-success btn-sm azkar-counter-btn is-done" disabled>تم ' +
        total +
        " / " +
        total +
        '</button><div class="azkar-done-msg">تم الانتهاء من الذكر</div>'
      );
    }

    var next = recited + 1;
    return (
      '<button type="button" class="btn btn-outline-warning btn-sm azkar-counter-btn" data-azkar-counter="' +
      escapeAttr(item.id) +
      '">تم ' +
      next +
      " / " +
      total +
      "</button>"
    );
  }

  function renderOneCard(item, stagger) {
    var col = document.createElement("div");
    col.className = "col-12 col-md-6 col-lg-4";
    col.style.setProperty("--azkar-stagger", String(stagger || 0));

    var fav = window.AzkarFavorites && AzkarFavorites.isFavorite(item.id);
    var desc =
      item.description && String(item.description).trim()
        ? '<div class="azkar-desc">' + escapeHtml(item.description) + "</div>"
        : "";
    var ref =
      item.reference && String(item.reference).trim()
        ? '<div class="azkar-ref">' + escapeHtml(item.reference) + "</div>"
        : "";

    var counterBlock = buildCounterButtonHtml(item);

    col.innerHTML =
      '<div class="card azkar-card h-100 shadow-sm" data-azkar-id="' +
      escapeAttr(item.id) +
      '">' +
      '<div class="card-body d-flex flex-column">' +
      '<p class="azkar-text flex-grow-1">' +
      escapeHtml(item.content) +
      "</p>" +
      '<div class="azkar-meta mt-2"><span class="azkar-repeat-label">عدد التكرار:</span> ' +
      item._repeatTotal +
      "</div>" +
      desc +
      ref +
      '<div class="azkar-actions d-flex flex-wrap gap-2 mt-3 justify-content-center">' +
      '<button type="button" class="btn btn-sm azkar-btn-copy btn-outline-light" data-azkar-copy="' +
      escapeAttr(item.id) +
      '">نسخ</button>' +
      '<button type="button" class="btn btn-sm btn-outline-warning azkar-btn-fav' +
      (fav ? " active" : "") +
      '" data-azkar-fav="' +
      escapeAttr(item.id) +
      '">' +
      (fav ? "♥ في المفضلة" : "♥ مفضلة") +
      "</button>" +
      "</div>" +
      '<div class="d-flex flex-column align-items-center mt-2 azkar-counter-wrap">' +
      counterBlock +
      "</div>" +
      "</div>" +
      "</div>";

    col.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target.closest("[data-azkar-copy],[data-azkar-fav],[data-azkar-counter]") : null;
      if (!t) return;
      var copyId = t.getAttribute("data-azkar-copy");
      if (copyId && azkarById[copyId]) {
        copyZekrText(azkarById[copyId].content);
        return;
      }
      var favId = t.getAttribute("data-azkar-fav");
      if (favId && window.AzkarFavorites) {
        AzkarFavorites.toggle(favId);
        renderAzkarCards();
        renderFavoriteAzkar();
        return;
      }
      var ctr = t.getAttribute("data-azkar-counter");
      if (ctr && azkarById[ctr]) {
        var it = azkarById[ctr];
        var total = it._repeatTotal;
        var r = getRecited(ctr);
        if (r >= total) return;
        r += 1;
        setRecited(ctr, r);
        renderAzkarCards();
        renderFavoriteAzkar();
      }
    });

    return col;
  }

  function renderAzkarCards() {
    if (!els.container) return;
    els.container.innerHTML = "";
    var list = getFilteredItemsForCurrentCategory();
    if (!list.length) {
      els.container.innerHTML =
        '<div class="col-12 azkar-empty">لا توجد أذكار مطابقة</div>';
      return;
    }
    for (var i = 0; i < list.length; i++) {
      els.container.appendChild(renderOneCard(list[i], i));
    }
  }

  function renderFavoriteAzkar() {
    if (!els.favContainer) return;
    els.favContainer.innerHTML = "";
    var ids = AzkarFavorites.getIds();
    if (!ids.length) {
      els.favContainer.innerHTML =
        '<div class="col-12 azkar-empty">لا توجد أذكار في المفضلة بعد.</div>';
      return;
    }
    var stagger = 0;
    for (var i = 0; i < ids.length; i++) {
      var item = azkarById[ids[i]];
      if (!item) continue;
      els.favContainer.appendChild(renderOneCard(item, stagger++));
    }
    if (!stagger) {
      els.favContainer.innerHTML =
        '<div class="col-12 azkar-empty">لا توجد أذكار في المفضلة بعد.</div>';
    }
  }

  function setLoading(loading) {
    if (els.loading) els.loading.classList.toggle("d-none", !loading);
  }

  function setError(show) {
    if (els.error) els.error.classList.toggle("d-none", !show);
  }

  function onSearchInput() {
    renderAzkarCards();
  }

  function initDomRefs() {
    els.categoryButtons = $("azkar-category-buttons");
    els.search = $("azkar-search");
    els.loading = $("azkar-loading");
    els.error = $("azkar-error");
    els.container = $("azkar-container");
    els.favContainer = $("favorite-azkar-container");
  }

  function loadAzkar() {
    initDomRefs();
    setError(false);
    setLoading(true);

    fetch(AZKAR_API)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        azkarRawJson = data;
        buildCatalog(data);
        if (!categoryKeys.length) throw new Error("empty");

        currentCategory = categoryKeys[0];
        renderCategoryButtons();
        if (els.search) {
          els.search.addEventListener("input", onSearchInput);
        }
        setLoading(false);
        renderAzkarCards();
        renderFavoriteAzkar();
      })
      .catch(function () {
        azkarRawJson = null;
        setLoading(false);
        setError(true);
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loadAzkar);
  } else {
    loadAzkar();
  }
})();
