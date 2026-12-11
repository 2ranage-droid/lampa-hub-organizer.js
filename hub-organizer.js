(function () {
  'use strict';

  if (window.lampaHubOrganizerLoaded) return;
  window.lampaHubOrganizerLoaded = true;

  var PLUGIN_ID = 'lampa_hub_organizer';
  var STORAGE_KEY = 'lampa_hub_organizer_cfg';

  var DEFAULT_CFG = {
    sort_settings: true,
    group_settings: true,
    quick_panel: true,
    auto_cycle_sources: true,
    source_timeout_ms: 3500,
    prefer_lang: 'ukr',
    prefer_quality: '1080p'
  };

  function loadCfg() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      return Object.assign({}, DEFAULT_CFG, parsed);
    } catch (e) {
      return Object.assign({}, DEFAULT_CFG);
    }
  }

  function saveCfg(cfg) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch (e) {}
  }

  var cfg = loadCfg();

  // =========================================================================
  // 1. КАТЕГОРИЗАЦІЯ ТА СОРТУВАННЯ МЕНЮ НАЛАШТУВАНЬ
  // =========================================================================
  var CATEGORIES = [
    {
      id: 'appearance',
      title: '1. Зовнішній вигляд і теми',
      keywords: ['сезон', 'season', 'тема', 'theme', 'фон', 'background', 'ui', 'інтерфейс', 'ікон', 'menu']
    },
    {
      id: 'search',
      title: '2. Пошук, парсери і джерела',
      keywords: ['пошук', 'search', 'парсер', 'parser', 'джерел', 'source', 'торент', 'torrent', 'jac', 'num', 'torr']
    },
    {
      id: 'player',
      title: '3. Плеєр, озвучка і субтитри',
      keywords: ['плеєр', 'player', 'озвуч', 'audio', 'мова', 'lang', 'субтитр', 'sub', 'якість', 'quality', '4k']
    },
    {
      id: 'other',
      title: '4. Інші розширення',
      keywords: []
    }
  ];

  function detectCategory(labelText) {
    var txt = (labelText || '').toLowerCase();
    for (var i = 0; i < CATEGORIES.length - 1; i++) {
      var cat = CATEGORIES[i];
      for (var k = 0; k < cat.keywords.length; k++) {
        if (txt.indexOf(cat.keywords[k]) !== -1) {
          return cat.id;
        }
      }
    }
    return 'other';
  }

  function injectOrganizerStyles() {
    if (document.getElementById('hub-organizer-style')) return;
    var style = document.createElement('style');
    style.id = 'hub-organizer-style';
    style.textContent = [
      '.hub-group-header {',
      '  padding: 10px 16px 4px;',
      '  font-size: 0.78em;',
      '  letter-spacing: 0.06em;',
      '  text-transform: uppercase;',
      '  opacity: 0.65;',
      '  pointer-events: none;',
      '}',
      '.hub-quick-bar {',
      '  display: flex;',
      '  flex-wrap: wrap;',
      '  gap: 8px;',
      '  margin: 12px 0;',
      '  padding: 10px 12px;',
      '  border-radius: 12px;',
      '  background: rgba(255, 255, 255, 0.06);',
      '  border: 1px solid rgba(255, 255, 255, 0.12);',
      '}',
      '.hub-quick-bar__title {',
      '  width: 100%;',
      '  font-size: 0.8em;',
      '  opacity: 0.75;',
      '  margin-bottom: 2px;',
      '}',
      '.hub-quick-btn {',
      '  padding: 8px 14px;',
      '  border-radius: 9px;',
      '  background: rgba(255, 255, 255, 0.1);',
      '  border: 1px solid transparent;',
      '  cursor: pointer;',
      '  transition: transform 0.15s ease, border-color 0.15s ease, background 0.15s ease;',
      '}',
      '.hub-quick-btn:hover, .hub-quick-btn.focus {',
      '  transform: scale(1.04);',
      '  background: rgba(255, 255, 255, 0.2);',
      '  border-color: rgba(255, 255, 255, 0.45);',
      '}',
      '.hub-badge-match {',
      '  display: inline-block;',
      '  margin-left: 6px;',
      '  padding: 1px 6px;',
      '  border-radius: 6px;',
      '  font-size: 0.75em;',
      '  background: rgba(80, 200, 140, 0.22);',
      '  border: 1px solid rgba(80, 200, 140, 0.5);',
      '}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function organizeSettingsList(container) {
    if (!container || (!cfg.sort_settings && !cfg.group_settings)) return;

    var items = Array.prototype.slice.call(
      container.querySelectorAll('.settings-folder, .settings__row, [data-component]')
    );
    if (items.length < 2) return;

    // Прибираємо старі заголовки груп перед перебудовою
    Array.prototype.forEach.call(container.querySelectorAll('.hub-group-header'), function (h) {
      h.remove();
    });

    var buckets = {
      appearance: [],
      search: [],
      player: [],
      other: []
    };

    items.forEach(function (el) {
      if (el.dataset.hubSkip === '1') return;
      var text = (el.textContent || '').trim();
      var catId = detectCategory(text);
      el.dataset.hubCat = catId;
      el.dataset.hubSortName = text.toLowerCase();
      buckets[catId].push(el);
    });

    CATEGORIES.forEach(function (cat) {
      var list = buckets[cat.id];
      if (!list || !list.length) return;

      if (cfg.sort_settings) {
        list.sort(function (a, b) {
          return a.dataset.hubSortName.localeCompare(b.dataset.hubSortName, 'uk');
        });
      }

      if (cfg.group_settings) {
        var header = document.createElement('div');
        header.className = 'hub-group-header';
        header.textContent = cat.title;
        container.appendChild(header);
      }

      list.forEach(function (el) {
        container.appendChild(el);
      });
    });
  }

  // =========================================================================
  // 2. ЄДИНА ПАНЕЛЬ КНОПОК У КАРТЦІ ФІЛЬМУ
  // =========================================================================
  function collectCardActionButtons(cardRoot) {
    if (!cardRoot || !cfg.quick_panel) return;
    if (cardRoot.querySelector('.hub-quick-bar')) return;

    var actionContainer =
      cardRoot.querySelector('.full-start__buttons') ||
      cardRoot.querySelector('.buttons--container');
    if (!actionContainer) return;

    var buttons = Array.prototype.slice.call(
      actionContainer.querySelectorAll('.full-start__button, .button, button')
    ).filter(function (btn) {
      return !btn.closest('.hub-quick-bar') && (btn.textContent || '').trim().length > 0;
    });

    if (buttons.length < 2) return;

    var bar = document.createElement('div');
    bar.className = 'hub-quick-bar selector';
    bar.setAttribute('tabindex', '0');

    var title = document.createElement('div');
    title.className = 'hub-quick-bar__title';
    title.textContent = 'Швидкий запуск модулів (' + buttons.length + ')';
    bar.appendChild(title);

    buttons.forEach(function (origBtn) {
      var label = (origBtn.textContent || '').trim();
      var chip = document.createElement('div');
      chip.className = 'hub-quick-btn selector';
      chip.setAttribute('tabindex', '0');
      chip.textContent = label;

      chip.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        origBtn.click();
      });

      bar.appendChild(chip);
    });

    actionContainer.parentNode.insertBefore(bar, actionContainer);
  }

  // =========================================================================
  // 3. АВТОПЕРЕБІР ПІДКЛЮЧЕНИХ ДЖЕРЕЛ ТА ПІДСВІТКА ПРІОРИТЕТІВ
  // =========================================================================
  function scoreResultItem(el) {
    var txt = (el.textContent || '').toLowerCase();
    var score = 0;

    if (cfg.prefer_lang && txt.indexOf(cfg.prefer_lang.toLowerCase()) !== -1) {
      score += 10;
    }
    if (cfg.prefer_quality && txt.indexOf(cfg.prefer_quality.toLowerCase()) !== -1) {
      score += 5;
    }
    return score;
  }

  function rankAndHighlightResults(listContainer) {
    if (!listContainer) return;
    var rows = Array.prototype.slice.call(listContainer.children);
    if (rows.length < 2) return;

    var scored = rows.map(function (el, idx) {
      return { el: el, idx: idx, score: scoreResultItem(el) };
    });

    var hasAnyMatch = scored.some(function (item) {
      return item.score > 0;
    });
    if (!hasAnyMatch) return;

    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.idx - b.idx;
    });

    scored.forEach(function (item) {
      if (item.score > 0 && !item.el.querySelector('.hub-badge-match')) {
        var badge = document.createElement('span');
        badge.className = 'hub-badge-match';
        badge.textContent = 'Пріоритет';
        var target = item.el.querySelector('.title, .name, .torrent-item__name') || item.el;
        target.appendChild(badge);
      }
      listContainer.appendChild(item.el);
    });
  }

  function runSourceAutoCycle(queryText, providers, onResult, onExhausted) {
    if (!cfg.auto_cycle_sources || !Array.isArray(providers) || !providers.length) {
      if (typeof onExhausted === 'function') onExhausted();
      return;
    }

    var index = 0;
    var finished = false;

    function tryNext() {
      if (finished) return;
      if (index >= providers.length) {
        finished = true;
        if (typeof onExhausted === 'function') onExhausted();
        return;
      }

      var current = providers[index++];
      var settled = false;

      var timer = setTimeout(function () {
        if (settled || finished) return;
        settled = true;
        tryNext();
      }, cfg.source_timeout_ms || 3500);

      try {
        current.search(
          queryText,
          function (items) {
            if (settled || finished) return;
            settled = true;
            clearTimeout(timer);

            if (Array.isArray(items) && items.length > 0) {
              finished = true;
              if (typeof onResult === 'function') onResult(items, current);
            } else {
              tryNext();
            }
          },
          function () {
            if (settled || finished) return;
            settled = true;
            clearTimeout(timer);
            tryNext();
          }
        );
      } catch (e) {
        if (!settled && !finished) {
          settled = true;
          clearTimeout(timer);
          tryNext();
        }
      }
    }

    tryNext();
  }

  // Експортуємо хелпер у глобальний об'єкт для зовнішніх або майбутніх модулів
  window.LampaHubOrganizer = {
    runSourceAutoCycle: runSourceAutoCycle,
    rankAndHighlightResults: rankAndHighlightResults,
    reorganizeSettings: function () {
      var list = document.querySelector('.settings__body, .settings-main__body');
      if (list) organizeSettingsList(list);
    }
  };

  // =========================================================================
  // 4. СПОСТЕРЕЖЕННЯ ЗА DOM (БЕЗ ВАЖКОГО ОПИТУВАННЯ)
  // =========================================================================
  var debounceTimer = null;

  function handleDomMutations() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function () {
      var settingsBody = document.querySelector('.settings__body, .settings-main__body');
      if (settingsBody) organizeSettingsList(settingsBody);

      var fullCards = document.querySelectorAll('.full-start, .full-start-new');
      Array.prototype.forEach.call(fullCards, function (card) {
        collectCardActionButtons(card);
      });

      var resultLists = document.querySelectorAll('.torrent-list, .search-results__list');
      Array.prototype.forEach.call(resultLists, function (resList) {
        rankAndHighlightResults(resList);
      });
    }, 120);
  }

  // =========================================================================
  // 5. РЕЄСТРАЦІЯ НАЛАШТУВАНЬ У LAMPA
  // =========================================================================
  function registerSettings() {
    if (!window.Lampa || !Lampa.SettingsApi) return;

    Lampa.SettingsApi.addComponent({
      component: PLUGIN_ID,
      name: 'Hub Organizer (Порядок і пошук)',
      icon: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="8" height="7" rx="2" stroke="currentColor" stroke-width="2"/><rect x="13" y="4" width="8" height="7" rx="2" stroke="currentColor" stroke-width="2"/><rect x="3" y="13" width="18" height="7" rx="2" stroke="currentColor" stroke-width="2"/></svg>'
    });

    Lampa.SettingsApi.addParam({
      component: PLUGIN_ID,
      param: {
        name: 'hub_group_settings',
        type: 'trigger',
        default: cfg.group_settings
      },
      field: {
        name: 'Групувати розділи налаштувань',
        description: 'Розкладає пункти встановлених і нових плагінів за категоріями'
      },
      onChange: function (value) {
        cfg.group_settings = Boolean(value);
        saveCfg(cfg);
        handleDomMutations();
      }
    });

    Lampa.SettingsApi.addParam({
      component: PLUGIN_ID,
      param: {
        name: 'hub_sort_settings',
        type: 'trigger',
        default: cfg.sort_settings
      },
      field: {
        name: 'Сортувати пункти всередині груп',
        description: 'Упорядковує розділи за алфавітом'
      },
      onChange: function (value) {
        cfg.sort_settings = Boolean(value);
        saveCfg(cfg);
        handleDomMutations();
      }
    });

    Lampa.SettingsApi.addParam({
      component: PLUGIN_ID,
      param: {
        name: 'hub_quick_panel',
        type: 'trigger',
        default: cfg.quick_panel
      },
      field: {
        name: 'Єдина панель кнопок у картці',
        description: 'Збирає кнопки плагінів у компактний рядок швидкого запуску'
      },
      onChange: function (value) {
        cfg.quick_panel = Boolean(value);
        saveCfg(cfg);
        handleDomMutations();
      }
    });

    Lampa.SettingsApi.addParam({
      component: PLUGIN_ID,
      param: {
        name: 'hub_prefer_lang',
        type: 'select',
        values: {
          ukr: 'Українська (UKR / UA)',
          eng: 'Англійська (ENG)',
          any: 'Без пріоритету мови'
        },
        default: cfg.prefer_lang
      },
      field: {
        name: 'Пріоритетна мова у результатах',
        description: 'Піднімає вище варіанти з обраною мовою'
      },
      onChange: function (value) {
        cfg.prefer_lang = value;
        saveCfg(cfg);
        handleDomMutations();
      }
    });
  }

  function init() {
    injectOrganizerStyles();
    registerSettings();

    var observer = new MutationObserver(handleDomMutations);
    observer.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true
    });

    handleDomMutations();
  }

  if (window.appready) {
    init();
  } else if (window.Lampa && Lampa.Listener) {
    Lampa.Listener.follow('app', function (e) {
      if (e.type === 'ready') init();
    });
  } else {
    window.addEventListener('DOMContentLoaded', init);
  }
})();
