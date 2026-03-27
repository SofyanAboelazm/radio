/**
 * تخزين مفضلة الأذكار بشكل منفصل عن مفضلة الراديو.
 * المفتاح: favoriteAzkar
 */
(function (global) {
  "use strict";

  var STORAGE_KEY = "favoriteAzkar";

  function getIds() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function setIds(ids) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  }

  global.AzkarFavorites = {
    STORAGE_KEY: STORAGE_KEY,

    getIds: getIds,

    isFavorite: function (id) {
      return getIds().indexOf(id) !== -1;
    },

    add: function (id) {
      var ids = getIds();
      if (ids.indexOf(id) === -1) {
        ids.push(id);
        setIds(ids);
      }
    },

    remove: function (id) {
      setIds(getIds().filter(function (x) {
        return x !== id;
      }));
    },

    toggle: function (id) {
      if (this.isFavorite(id)) {
        this.remove(id);
        return false;
      }
      this.add(id);
      return true;
    },
  };
})(typeof window !== "undefined" ? window : this);
