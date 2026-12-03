/* Workspace icon + color labels, and a per-project tint on each project's session
 * block in the sidebar. Client half: no build step, loaded through the ModuleLoader. */
window.__ModuleLoader__.load({
  id: 'dsh-workspace-decor',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'workspace-decor'
    const STORAGE_KEY = 'dsh-workspace-decor.v1'
    const ROW_PREFIX = 'workspace:'
    const SIDEBAR_SCOPE = '[class*="_sidebar"]'
    const ICONS = [
      '📁', '🧩', '🛠️', '🧪', '🎨', '📝', '📊', '🚀', '🔧', '🧠', '🕹️', '🏗️',
      '🌐', '📦', '💡', '🔬', '🎬', '🎧', '🗂️', '🏠', '⚙️', '📚', '✨', '🧭',
    ]
    // Keep a previously chosen icon selectable even if the catalogue changed since.
    const withCurrentIcon = current => (
      current !== null && current !== undefined && !ICONS.includes(current)
        ? [current].concat(ICONS)
        : ICONS
    )
    const COLORS = [
      { id: 'blue', value: '#4C8DFF' },
      { id: 'cyan', value: '#22B8CF' },
      { id: 'teal', value: '#12B886' },
      { id: 'green', value: '#37B24D' },
      { id: 'lime', value: '#74B816' },
      { id: 'amber', value: '#F59F00' },
      { id: 'orange', value: '#F76707' },
      { id: 'red', value: '#F03E3E' },
      { id: 'pink', value: '#E64980' },
      { id: 'grape', value: '#AE3EC9' },
      { id: 'violet', value: '#7950F2' },
      { id: 'slate', value: '#868E96' },
    ]
    function hashOf(value) {
      let hash = 0
      for (let index = 0; index < value.length; index++) hash = (hash * 31 + value.charCodeAt(index)) % 0x7fffffff
      return hash
    }
    function hslToHex(hue, saturation, lightness) {
      const s = saturation / 100
      const l = lightness / 100
      const k = n => (n + hue / 30) % 12
      const a = s * Math.min(l, 1 - l)
      const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
      const to = value => {
        const text = Math.round(value * 255).toString(16)
        return text.length === 1 ? '0' + text : text
      }
      return '#' + to(f(0)) + to(f(8)) + to(f(4))
    }
    function luminanceOf(color) {
      if (typeof color !== 'string' || color.length !== 7 || color.charAt(0) !== '#') return 0.5
      const r = parseInt(color.slice(1, 3), 16)
      const g = parseInt(color.slice(3, 5), 16)
      const b = parseInt(color.slice(5, 7), 16)
      return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
    }
    /* Every workspace keeps a colour derived from its id — a fixed hue, so it never
     * moves when other projects come and go, and two projects rarely share one. */
    function autoColorFor(workspaceId) {
      return hslToHex(hashOf(String(workspaceId)) % 360, 70, 50)
    }
    function effectiveEntry(workspaceId) {
      const stored = entryOf(workspaceId)
      const explicit = typeof stored.color === 'string' && stored.color !== '' ? stored.color : null
      return {
        icon: typeof stored.icon === 'string' && stored.icon !== '' ? stored.icon : null,
        color: explicit !== null ? explicit : autoColorFor(workspaceId),
        auto: explicit === null,
      }
    }
    /* The same percentage reads stronger on white than on near-black, so the
     * tint is lighter in the light palette. */
    function isDarkTheme() {
      return document.body.hasAttribute('data-ds-dark-theme') || document.documentElement.hasAttribute('data-ds-dark-theme')
    }
    const CSS = [
      '.dws-root{position:fixed;inset:0;z-index:1200;pointer-events:none;}',
      '.dws-backdrop{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;',
      'background:var(--dsw-alias-bg-mask-1,rgba(0,0,0,.38));pointer-events:auto;}',
      '.dws-card{width:min(430px,calc(100vw - 32px));max-height:calc(100vh - 80px);overflow:auto;',
      'box-sizing:border-box;padding:18px;border-radius:14px;display:flex;flex-direction:column;gap:14px;',
      'background:var(--dsw-alias-bg-base,#161616);color:var(--dsw-alias-label-primary,#f2f2f2);',
      'border:1px solid var(--dsw-alias-border-l3,rgba(128,128,128,.35));',
      'box-shadow:0 18px 48px rgba(0,0,0,.32);font:inherit;line-height:1.5;}',
      '.dws-head{display:flex;flex-direction:column;gap:2px;}',
      '.dws-title{margin:0;font-size:15px;font-weight:600;}',
      '.dws-sub{margin:0;font-size:12px;opacity:.6;word-break:break-all;}',
      '.dws-label{font-size:12px;font-weight:600;letter-spacing:.02em;opacity:.75;}',
      '.dws-grid{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;}',
      '.dws-cell{height:34px;display:flex;align-items:center;justify-content:center;padding:0;',
      'font-size:16px;line-height:1;cursor:pointer;border-radius:8px;',
      'background:var(--dsw-alias-bg-l2,rgba(128,128,128,.12));',
      'border:1px solid transparent;color:inherit;}',
      '.dws-cell:hover{background:var(--dsw-alias-bg-l3,rgba(128,128,128,.2));}',
      '.dws-cell[aria-pressed=true]{border-color:var(--dws-accent,#4C8DFF);',
      'background:var(--dws-accent-soft,rgba(76,141,255,.18));}',
      '.dws-cells{margin:0;padding:0;display:grid;grid-template-columns:repeat(6,1fr);gap:8px;}',
      '.dws-dot{width:100%;height:28px;border-radius:8px;border:1px solid transparent;cursor:pointer;padding:0;}',
      '.dws-dot[aria-pressed=true]{outline:2px solid currentColor;outline-offset:2px;}',
      '.dws-preview{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;',
      'background:var(--dsw-alias-bg-l1,rgba(128,128,128,.08));}',
      '.dws-previewBadge{width:22px;height:22px;border-radius:6px;display:flex;align-items:center;',
      'justify-content:center;font-size:13px;line-height:1;}',
      '.dws-previewText{font-size:13px;font-weight:600;}',
      '.dws-hint{font-size:11px;opacity:.55;}',
      '.dws-foot{display:flex;justify-content:flex-end;gap:8px;}',
      '.dws-btn{height:30px;padding:0 14px;border-radius:8px;cursor:pointer;font:inherit;font-size:12px;',
      'background:transparent;color:inherit;border:1px solid var(--dsw-alias-border-l3,rgba(128,128,128,.35));}',
      '.dws-btn:hover{background:var(--dsw-alias-bg-l2,rgba(128,128,128,.14));}',
      '.dws-btnPrimary{border-color:transparent;background:var(--dws-accent,#4C8DFF);color:var(--dws-on-accent,#fff);}',
      '.dws-btnPrimary:hover{background:var(--dws-accent,#4C8DFF);filter:brightness(1.08);}',
      /* rows ------------------------------------------------------------- */
      '[data-dws-row]{position:relative;}',
      '[data-dws-row]::before{content:"";position:absolute;left:0;top:3px;bottom:3px;width:3px;',
      'border-radius:0 2px 2px 0;background:var(--dws-accent,transparent);}',
      '[data-dws-active="0"]::before{opacity:.45;}',
      '[data-dws-glyph]{display:inline-flex;align-items:center;justify-content:center;',
      'min-width:20px;border-radius:6px;}',
      '[data-dws-glyph] > svg{display:none!important;}',
      '[data-dws-glyph]::before{content:attr(data-dws-glyph);font-size:13px;line-height:1;}',
      '[data-dws-glyph][data-dws-ring="1"]{box-shadow:0 0 0 1.5px var(--dws-accent);',
      'background:var(--dws-accent-soft,rgba(76,141,255,.16));}',
      '[data-dws-glyph]::before{color:var(--dws-accent,inherit);}',
      '[data-dws-row]:hover [data-dws-glyph]{display:inline-flex!important;}',
      '[data-dws-row][aria-expanded="false"] [data-dws-glyph]::before{opacity:.55;}',
      '[data-dws-glyph]{cursor:pointer;}',
      /* workspace picker: the project colour also marks the picker entries ----- */
      '.dws-menuDot{width:7px;height:7px;border-radius:50%;flex:0 0 auto;margin-right:1px;',
      'background:var(--dws-accent,#4C8DFF);box-shadow:0 0 0 1.5px var(--dws-accent-soft,rgba(76,141,255,.18));}',
      '[data-dws-menu-item]{position:relative;}',
      '[data-dws-menu-item]{background-image:linear-gradient(var(--dws-accent-bg,var(--dws-accent-soft,transparent)),var(--dws-accent-bg,var(--dws-accent-soft,transparent)));',
      'box-shadow:inset 3px 0 0 0 var(--dws-accent,transparent);}',
      '[data-dws-pick="1"]{background:var(--dws-accent-soft,rgba(76,141,255,.14))!important;',
      'border-color:var(--dws-accent-line,rgba(76,141,255,.42))!important;}',
      /* in-conversation project chip: the same colour, inside the chat window -- */
      '.dws-chip{display:inline-flex;align-items:center;gap:5px;max-width:170px;padding:2px 8px;',
      'border-radius:999px;font-size:11px;line-height:1.6;color:var(--dws-accent,inherit);',
      'background:var(--dws-accent-soft,rgba(76,141,255,.16));border:1px solid var(--dws-accent-line,transparent);}',
      '.dws-chipGlyph{font-size:11px;line-height:1;}',
      '.dws-chipLabel{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.dws-turnChip{opacity:.92;}',
      /* the same project chip, in the composer toolbar (left of the model seat) */
      '.dws-inputChip{flex:0 1 auto;min-width:0;max-width:150px;margin-left:2px;',
      'font:inherit;cursor:pointer;user-select:none;}',
      '.dws-inputChip:hover{filter:brightness(1.06);}',
      '.dws-inputChip:active{transform:translateY(.5px);}',
      '.dws-inputChip .dws-chipLabel{min-width:0;max-width:112px;}',
      '.dws-inputChipCompact .dws-chipLabel{display:none;}',
      '.dws-inputChipCompact{max-width:none;padding:0 7px;height:24px;}',
      '@media (max-width:1180px){.dws-inputChip .dws-chipLabel{max-width:64px;}}',
      /* the project switcher: the composer chip opens the list of every project */
      '.dws-switcher{position:fixed;z-index:1500;min-width:190px;max-width:280px;padding:6px;',
      'border-radius:12px;border:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.24));',
      /* the wallpaper themes give the page a transparent page background, so a
       * popover painted with --dsw-alias-bg-base would let the copy behind it
       * show through: paint our own frosted surface instead. */
      'background:var(--dws-surface,rgba(48,49,54,.72));backdrop-filter:var(--dws-veil,blur(40px) saturate(1.5));',
      'color:var(--dsw-alias-label-primary,#e6e6e6);',
      'font-size:12px;box-shadow:0 14px 34px rgba(0,0,0,.34);',
      '-webkit-app-region:no-drag;}',
      '.dws-switcherHead{padding:4px 8px 6px;font-size:11px;opacity:.62;}',
      '.dws-switcherList{display:flex;flex-direction:column;gap:2px;',
      'max-height:min(52vh,320px);overflow-y:auto;',
      /* The host scrollbar would otherwise punch the platform chrome through this
       * frosted card: draw a hairline thumb instead. */
      'scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.22) transparent;}',
      '.dws-switcherList::-webkit-scrollbar{width:6px;}',
      '.dws-switcherList::-webkit-scrollbar-thumb{background:rgba(255,255,255,.22);border-radius:6px;}',
      '.dws-switcherList::-webkit-scrollbar-track{background:transparent;}',
      /* Every entry carries its project colour as a filled row, not only as a
       * 7px dot: the whole row is readable from colour alone. Hover brightens the
       * same tint instead of replacing it with a neutral grey. */
      '.dws-switcherItem{display:flex;align-items:center;gap:8px;width:100%;min-width:0;',
      'padding:6px 8px;border:0;border-radius:8px;color:inherit;',
      'background:var(--dws-item-bg,transparent);',
      'box-shadow:inset 3px 0 0 0 var(--dws-accent,transparent);',
      'font:inherit;font-size:12px;line-height:1.3;text-align:left;cursor:pointer;',
      'user-select:none;-webkit-app-region:no-drag;transition:filter .15s ease;}',
      '.dws-switcherItem:hover{filter:brightness(1.16);}',
      '.dws-switcherItem:focus-visible{outline:2px solid var(--dws-accent-line,rgba(76,141,255,.5));',
      'outline-offset:1px;}',
      '.dws-switcherItem[aria-current="true"]{background:var(--dws-item-bg-strong,var(--dws-accent-soft,rgba(76,141,255,.16)));',
      'box-shadow:inset 3px 0 0 0 var(--dws-accent,transparent),inset 0 0 0 1px var(--dws-accent-line,transparent);}',
      /* Picking next to the row: the row opens the latest conversation, the ＋
       * button next to it starts a new one in the same project. */
      '.dws-switcherRow{display:flex;align-items:stretch;gap:4px;}',
      '.dws-switcherRow > .dws-switcherItem{flex:1 1 auto;width:auto;}',
      '.dws-switcherNew{flex:0 0 auto;width:28px;display:flex;align-items:center;justify-content:center;',
      'padding:0;border:1px solid transparent;border-radius:8px;cursor:pointer;font:inherit;font-size:14px;',
      'line-height:1;color:var(--dws-accent,currentColor);background:var(--dws-item-bg,transparent);',
      'user-select:none;-webkit-app-region:no-drag;transition:filter .15s ease,background .15s ease;}',
      '.dws-switcherNew:hover{filter:brightness(1.25);',
      'background:var(--dws-item-bg-strong,var(--dws-accent-soft,rgba(76,141,255,.16)));}',
      '.dws-switcherNew:focus-visible{outline:2px solid var(--dws-accent-line,rgba(76,141,255,.5));',
      'outline-offset:1px;}',
      '.dws-switcherGlyph{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;',
      'width:20px;height:20px;border-radius:6px;font-size:11px;line-height:1;',
      'color:var(--dws-accent,currentColor);background:var(--dws-accent-soft,rgba(128,128,128,.12));}',
      '.dws-switcherName{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;',
      'white-space:nowrap;}',
      '.dws-switcherMark{flex:0 0 auto;font-size:11px;color:var(--dws-accent,currentColor);}',
      '.dws-switcherHint{margin-top:4px;padding:5px 8px 3px;font-size:11px;line-height:1.35;',
      'opacity:.5;border-top:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.2));}',
      /* project blocks: the block holding a project row and its sessions ------- */
      '[data-dws-group]{border-radius:10px;background:var(--dws-group-tint,transparent);',
      'transition:background .22s ease;}',
      '[data-dws-group-active="1"]{box-shadow:inset 0 0 0 1px var(--dws-group-line,transparent);}',
      /* The selected session keeps the project colour instead of the neutral hover grey. */
      '[data-dws-group] [data-row-key^="session:"][class*="selected"]{background-color:var(--dws-group-select,transparent)!important;}',
      '.dws-card:focus{outline:none;}',
      '@media (max-height:680px){',
      '.dws-card{gap:10px;padding:14px;}',
      '.dws-grid{grid-template-columns:repeat(6,1fr);}',
      '.dws-cells{grid-template-columns:repeat(6,1fr);gap:6px;}',
      '}',
    ].join('\n')

    /* ---------------------------------------------------------------- state */
    function readEntries() {
      try {
        const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}')
        return parsed !== null && typeof parsed === 'object' ? parsed : {}
      } catch (error) {
        return {}
      }
    }
    function writeEntries(value) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
      } catch (error) {
        /* storage unavailable: keep the in-memory value only */
      }
    }

    let entries = readEntries()
    let dialog = null
    let translate = key => key
    const listeners = new Set()
    const savedTokens = new Map()

    function notify() {
      for (const listener of listeners) {
        try {
          listener()
        } catch (error) {
          console.error('[workspace-decor] listener failed', error)
        }
      }
    }
    function subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    }
    function entryOf(workspaceId) {
      const value = entries[workspaceId]
      return value !== null && typeof value === 'object' ? value : {}
    }
    function updateEntry(workspaceId, patch) {
      const next = { ...entries }
      const merged = { ...entryOf(workspaceId), ...patch }
      for (const key of Object.keys(merged)) {
        if (merged[key] === null || merged[key] === undefined || merged[key] === '') delete merged[key]
      }
      if (Object.keys(merged).length === 0) delete next[workspaceId]
      else next[workspaceId] = merged
      entries = next
      writeEntries(next)
      notify()
    }
    let dialogReturnFocus = null
    function openDialog(payload) {
      dialogReturnFocus = document.activeElement
      dialog = payload
      notify()
    }
    function closeDialog() {
      if (dialog === null) return
      const previous = dialogReturnFocus
      dialogReturnFocus = null
      dialog = null
      notify()
      window.setTimeout(() => {
        if (previous !== null && previous.isConnected && typeof previous.focus === 'function') {
          try { previous.focus() } catch (error) { /* gone */ }
          return
        }
        const row = document.querySelector('[data-dws-row="1"][data-row-key]')
        if (row === null) return
        if (!row.hasAttribute('tabindex')) {
          row.setAttribute('tabindex', '-1')
          row.addEventListener('blur', () => row.removeAttribute('tabindex'), { once: true })
        }
        try { row.focus() } catch (error) { /* readonly */ }
      }, 0)
    }

    /* ----------------------------------------------------------- decoration */
    const WORKSPACE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    function rowWorkspaceId(row) {
      const key = row.getAttribute('data-row-key')
      if (key === null || !key.startsWith(ROW_PREFIX)) return null
      const value = key.slice(ROW_PREFIX.length)
      return WORKSPACE_ID.test(value) ? value : null
    }
    const FOLDER_TOKEN = /^[-a-zA-Z0-9]+_folder$/
    function folderSpan(row) {
      const spans = row.querySelectorAll('span')
      for (const span of spans) {
        const classes = typeof span.className === 'string' ? span.className.split(/\s+/) : []
        for (const name of classes) {
          if (FOLDER_TOKEN.test(name)) return span
        }
      }
      return row.querySelector('[class*="_folder"]')
    }
    function isActiveFolder(folder) {
      if (folder === null) return false
      if (typeof folder.className === 'string' && folder.className.includes('_folderActive')) return true
      const row = folder.parentElement
      if (row === null) return false
      return row.getAttribute('aria-current') === 'page' || row.getAttribute('data-active') === 'true'
    }
    function setAttr(node, name, value) {
      if (node.getAttribute(name) !== value) node.setAttribute(name, value)
    }
    function dropAttr(node, name) {
      if (node.hasAttribute(name)) node.removeAttribute(name)
    }
    function setVar(node, name, value) {
      if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value)
    }
    function applyRow(row, folder, workspaceId, entry) {
      const icon = entry.icon
      const color = entry.color
      const active = isActiveFolder(folder)
      if (color === null) {
        dropAttr(row, 'data-dws-row')
        dropAttr(row, 'data-dws-active')
        dropAttr(row, 'data-dws-auto')
        if (row.style.getPropertyValue('--dws-accent') !== '') row.style.removeProperty('--dws-accent')
        if (row.style.getPropertyValue('--dws-accent-soft') !== '') row.style.removeProperty('--dws-accent-soft')
        if (folder !== null) {
          dropAttr(folder, 'data-dws-glyph')
          dropAttr(folder, 'data-dws-ring')
        }
        return
      }
      const accent = color !== null ? color : 'var(--dsw-alias-link, #4C8DFF)'
      setAttr(row, 'data-dws-row', '1')
      const soft = colorToSoft(color)
      if (row.style.getPropertyValue('--dws-accent') !== accent) row.style.setProperty('--dws-accent', accent)
      if (row.style.getPropertyValue('--dws-accent-soft') !== soft) row.style.setProperty('--dws-accent-soft', soft)
      setAttr(row, 'data-dws-active', active ? '1' : '0')
      setAttr(row, 'data-dws-auto', entry.auto ? '1' : '0')
      if (folder !== null) {
        setAttr(folder, 'data-dws-glyph', icon !== null ? icon : '●')
        setAttr(folder, 'data-dws-ring', icon !== null ? '1' : '0')
      }
    }
    function colorToSoft(color) {
      if (typeof color !== 'string' || !color.startsWith('#') || color.length !== 7) return 'transparent'
      const r = parseInt(color.slice(1, 3), 16)
      const g = parseInt(color.slice(3, 5), 16)
      const b = parseInt(color.slice(5, 7), 16)
      return 'rgba(' + r + ',' + g + ',' + b + ',.16)'
    }
    /* A picker row is read as a block of colour, so its fill sits well above the
     * 16% soft used for thin chips and rings; the active row is one step stronger. */
    function itemTintOf(color, active) {
      if (typeof color !== 'string' || !color.startsWith('#') || color.length !== 7) return 'transparent'
      const weight = isDarkTheme() ? (active ? 32 : 22) : (active ? 26 : 16)
      return 'color-mix(in srgb, ' + color + ' ' + weight + '%, transparent)'
    }

    let syncFrame = 0
    function scheduleSync() {
      if (syncFrame !== 0) return
      syncFrame = window.requestAnimationFrame(() => {
        syncFrame = 0
        sync()
      })
    }
    function collectWorkspaceRows() {
      const found = new Set()
      const scopes = document.querySelectorAll(SIDEBAR_SCOPE)
      for (const scope of scopes) {
        for (const row of scope.querySelectorAll('[data-row-key]')) {
          if (rowWorkspaceId(row) !== null) found.add(row)
        }
      }
      if (found.size === 0) {
        for (const row of document.querySelectorAll('[data-row-key]')) {
          if (rowWorkspaceId(row) !== null) found.add(row)
        }
      }
      return Array.from(found)
    }
    /* The sidebar is walked at most once per pass: the row decoration, the project
     * blocks, the picker, the chips, the diagnostics and the switcher all read one
     * snapshot instead of rescanning the tree (or scanning it once per row). */
    function workspaceIndex() {
      const rows = collectWorkspaceRows()
      const byId = new Map()
      const byTitle = new Map()
      for (const row of rows) {
        const workspaceId = rowWorkspaceId(row)
        if (workspaceId === null) continue
        const title = titleOfRow(row)
        if (!byId.has(workspaceId)) byId.set(workspaceId, { row, title })
        if (title !== null && !byTitle.has(title)) byTitle.set(title, workspaceId)
      }
      return { rows, byId, byTitle }
    }
    let workspaceIndexCache = null
    function withWorkspaceIndex(fn) {
      if (workspaceIndexCache !== null) return fn(workspaceIndexCache)
      const cache = workspaceIndex()
      workspaceIndexCache = cache
      try {
        return fn(cache)
      } finally {
        workspaceIndexCache = null
      }
    }
    function currentIndex() {
      return workspaceIndexCache !== null ? workspaceIndexCache : workspaceIndex()
    }
    function workspaceRows() {
      return currentIndex().rows
    }
    function sync() {
      /* One sidebar scan per pass: the row decoration, groups, picker, chips and
       * diagnostics all read the same snapshot instead of re-querying the DOM. */
      withWorkspaceIndex(() => {
        /* The menu hangs off the chip; once the session moves, the chip follows or
         * disappears, and a menu anchored to a dead chip has to go with it. */
        if (switcher !== null && (!switcher.chip.isConnected
          || switcher.chip.getAttribute('data-dws-workspace') !== activeWorkspaceId())) {
          closeSwitcher(false)
        }
        for (const row of workspaceRows()) {
          const workspaceId = rowWorkspaceId(row)
          if (workspaceId === null) continue
          applyRow(row, folderSpan(row), workspaceId, effectiveEntry(workspaceId))
        }
        syncGroups()
        syncPicker()
        syncTurnChip()
        syncInputChip()
        writeDiagnostics()
      })
    }
    let lastDiagnostics = ''
    function writeDiagnostics() {
      try {
        const rows = workspaceRows()
        let decorated = 0
        const colors = {}
        for (const row of rows) {
          if (row.getAttribute('data-dws-row') === '1') decorated++
          const id = rowWorkspaceId(row)
          if (id === null) continue
          const entry = effectiveEntry(id)
          colors[String(id).slice(0, 8)] = { color: entry.color, auto: entry.auto }
        }
        const picker = document.querySelectorAll('[data-dws-menu-item]').length
        const chips = document.querySelectorAll('[data-dws-turn-chip]').length
        const inputChips = document.querySelectorAll('[data-dws-input-chip]').length
        const payload = JSON.stringify({ rows: rows.length, groups: groupCount, decorated, active: activeWorkspaceId(), picker, chips, inputChips, colors })
        if (payload === lastDiagnostics) return
        lastDiagnostics = payload
        window.localStorage.setItem(STORAGE_KEY + '.diagnostics', JSON.stringify({
          at: new Date().toISOString(),
          rows: rows.length,
          groups: groupCount,
          decorated,
          active: activeWorkspaceId(),
          picker,
          chips,
          inputChips,
          colors,
        }))
      } catch (error) { /* storage unavailable */ }
    }

    /* ---------------------------------------------------------- project blocks */
    /* The sidebar renders one group container per project: a block that holds the
     * project row followed by its sessions. Tinting that block paints the project's
     * whole session area, while the project row keeps its own icon and strip. */
    const GROUP_CLASS = 'groupSection'
    function activeWorkspaceId() {
      const row = document.querySelector('[data-dws-active="1"][data-row-key]')
      return row === null ? null : rowWorkspaceId(row)
    }
    function groupSections() {
      return document.querySelectorAll('div[class*="' + GROUP_CLASS + '"]')
    }
    /* The project row is the first child that is not a nested project block, so a
     * sub-project further down the tree never lends its colour to its parent. */
    function groupHead(section) {
      const kids = section.children
      for (let index = 0; index < kids.length; index++) {
        const kid = kids[index]
        if (typeof kid.className === 'string' && kid.className.includes(GROUP_CLASS)) continue
        const row = kid.matches('[data-row-key]') ? kid : kid.querySelector('[data-row-key]')
        if (row === null || row === undefined) continue
        const workspaceId = rowWorkspaceId(row)
        if (workspaceId !== null) return { workspaceId, row }
      }
      return null
    }
    function tintOf(color, active) {
      if (typeof color !== 'string' || color.charAt(0) !== '#') return 'transparent'
      const weight = isDarkTheme() ? (active ? 24 : 18) : (active ? 20 : 14)
      return 'color-mix(in srgb, ' + color + ' ' + weight + '%, transparent)'
    }
    function lineOf(color, active) {
      if (typeof color !== 'string' || color.charAt(0) !== '#') return 'transparent'
      return 'color-mix(in srgb, ' + color + ' ' + (active ? 55 : 38) + '%, transparent)'
    }
    function selectOf(color) {
      if (typeof color !== 'string' || color.charAt(0) !== '#') return 'transparent'
      return 'color-mix(in srgb, ' + color + ' ' + (isDarkTheme() ? 30 : 22) + '%, transparent)'
    }
    let groupCount = 0
    function syncGroups() {
      const sections = groupSections()
      groupCount = sections.length
      for (const section of sections) {
        const head = groupHead(section)
        if (head === null) {
          dropAttr(section, 'data-dws-group')
          dropAttr(section, 'data-dws-group-active')
          if (section.style.getPropertyValue('--dws-group-tint') !== '') section.style.removeProperty('--dws-group-tint')
          if (section.style.getPropertyValue('--dws-group-line') !== '') section.style.removeProperty('--dws-group-line')
          if (section.style.getPropertyValue('--dws-group-select') !== '') section.style.removeProperty('--dws-group-select')
          continue
        }
        const entry = effectiveEntry(head.workspaceId)
        const active = isActiveFolder(folderSpan(head.row))
        const tint = tintOf(entry.color, active)
        const line = lineOf(entry.color, active)
        const select = selectOf(entry.color)
        setAttr(section, 'data-dws-group', '1')
        setAttr(section, 'data-dws-group-active', active ? '1' : '0')
        if (section.style.getPropertyValue('--dws-group-tint') !== tint) section.style.setProperty('--dws-group-tint', tint)
        if (section.style.getPropertyValue('--dws-group-line') !== line) section.style.setProperty('--dws-group-line', line)
        if (section.style.getPropertyValue('--dws-group-select') !== select) section.style.setProperty('--dws-group-select', select)
      }
    }

    /* -------------------------------------------- project colour outside the sidebar */
    /* The picker that starts a new Session lists the Projects in a portal-rendered
     * Menu; that Menu is React-owned, so its entries are marked here (same colour,
     * same glyph) instead of being re-rendered. Text is the join key: a Project
     * title is unique inside the Workspace snapshot. */
    function titleOfRow(row) {
      const el = row.querySelector('[class*="_title"]')
      const text = el === null ? null : el.textContent
      return typeof text === 'string' && text.trim() !== '' ? text.trim() : null
    }
    function titleOfWorkspace(workspaceId) {
      const hit = currentIndex().byId.get(workspaceId)
      return hit === undefined ? null : hit.title
    }
    function workspaceByTitle() {
      return currentIndex().byTitle
    }
    function workspaceRowById(workspaceId) {
      const hit = currentIndex().byId.get(workspaceId)
      return hit === undefined ? null : hit.row
    }
    /* The sidebar keeps its list inside one scroll area; a pick inside the project
     * picker has to leave the list on the picked project, not somewhere above it. */
    function sectionOfRow(row) {
      let node = row.parentElement
      while (node !== null && node !== document.body) {
        if (typeof node.className === 'string' && node.className.indexOf('groupSection') >= 0) return node
        node = node.parentElement
      }
      return row
    }
    function scrollBoxOf(element) {
      let node = element.parentElement
      while (node !== null && node !== document.body) {
        const style = window.getComputedStyle(node)
        if ((style.overflowY === 'auto' || style.overflowY === 'scroll' || style.overflowY === 'overlay')
          && node.scrollHeight > node.clientHeight + 2) return node
        node = node.parentElement
      }
      return null
    }
    function revealPlan(workspaceId) {
      const row = workspaceRowById(workspaceId)
      if (row === null) return null
      const section = sectionOfRow(row)
      const box = scrollBoxOf(section)
      if (box === null) return { section, box: null, target: null }
      const boxRect = box.getBoundingClientRect()
      const rect = section.getBoundingClientRect()
      const offset = rect.top - boxRect.top + box.scrollTop
      const margin = Math.max(0, (box.clientHeight - Math.min(rect.height, box.clientHeight)) / 2)
      const target = Math.min(box.scrollHeight - box.clientHeight, Math.max(0, offset - margin))
      return { section, box, target }
    }
    /* 'missing' | 'aligned' | 'moved'. A dry run (apply=false) only reports the
     * distance, so the settle watcher can tell whether the list stopped moving. */
    function revealWorkspace(workspaceId, apply) {
      const plan = revealPlan(workspaceId)
      if (plan === null) return 'missing'
      if (plan.box === null) {
        if (apply) plan.section.scrollIntoView({ block: 'center', behavior: 'smooth' })
        return 'moved'
      }
      if (Math.abs(plan.box.scrollTop - plan.target) < 2) return 'aligned'
      if (!apply) return 'moved'
      if (typeof plan.box.scrollTo === 'function') plan.box.scrollTo({ top: plan.target, behavior: 'smooth' })
      else plan.box.scrollTop = plan.target
      return 'moved'
    }
    /* Jump once, then follow the list only until it stops moving: the old fixed
     * 320/700/1200 ms passes kept scrolling smooth for a second after the layout
     * had already settled. */
    function scheduleReveal(workspaceId, settle) {
      if (typeof workspaceId !== 'string' || workspaceId === '') return
      let tries = 0
      const jump = () => {
        if (revealWorkspace(workspaceId, true) === 'missing' && tries < 10) {
          tries += 1
          window.setTimeout(jump, 90)
        }
      }
      window.setTimeout(jump, 40)
      if (settle === false) return
      let passes = 0
      let steady = 0
      const check = () => {
        passes += 1
        const state = revealWorkspace(workspaceId, false)
        if (state === 'missing') {
          if (passes < 10) window.setTimeout(check, 120)
          return
        }
        if (state === 'moved') {
          steady = 0
          revealWorkspace(workspaceId, true)
        } else {
          steady += 1
        }
        if (steady >= 2 || passes >= 8) return
        window.setTimeout(check, 160)
      }
      window.setTimeout(check, 260)
    }
    function pickLabelOf(item) {
      const label = item.querySelector('[class*="_itemLabel"]')
      const text = label === null ? null : label.textContent
      return typeof text === 'string' && text.trim() !== '' ? text.trim() : null
    }
    function ensureDot(node) {
      let dot = node.querySelector('[data-dws-dot]')
      if (dot === null) {
        dot = document.createElement('span')
        dot.className = 'dws-menuDot'
        dot.setAttribute('data-dws-dot', '1')
        dot.setAttribute('aria-hidden', 'true')
        node.insertBefore(dot, node.firstChild)
      }
      return dot
    }
    function dropDot(node) {
      const dot = node.querySelector('[data-dws-dot]')
      if (dot !== null) dot.remove()
    }
    function paint(node, prefix, entry) {
      setAttr(node, prefix, '1')
      setVar(node, '--dws-accent', entry.color)
      setVar(node, '--dws-accent-soft', colorToSoft(entry.color))
      setVar(node, '--dws-accent-line', lineOf(entry.color, false))
      setVar(node, '--dws-accent-bg', itemTintOf(entry.color, false))
    }
    function unpaint(node, prefix) {
      dropAttr(node, prefix)
      node.style.removeProperty('--dws-accent')
      node.style.removeProperty('--dws-accent-soft')
      node.style.removeProperty('--dws-accent-line')
      node.style.removeProperty('--dws-accent-bg')
      dropDot(node)
    }
    function syncPicker() {
      const byTitle = workspaceByTitle()
      for (const menu of document.querySelectorAll('[role="menu"]')) {
        const items = menu.querySelectorAll('button[role="menuitem"]')
        for (const item of items) {
          const label = pickLabelOf(item)
          const workspaceId = label === null ? undefined : byTitle.get(label)
          if (workspaceId === undefined) {
            if (item.hasAttribute('data-dws-menu-item')) unpaint(item, 'data-dws-menu-item')
            dropAttr(item, 'data-dws-menu-id')
            continue
          }
          paint(item, 'data-dws-menu-item', effectiveEntry(workspaceId))
          setAttr(item, 'data-dws-menu-id', workspaceId)
          ensureDot(item)
        }
      }
      for (const button of document.querySelectorAll('button[aria-haspopup="menu"]')) {
        if (button.querySelector('svg[data-icon^="dsw-icon-folder-"]') === null) continue
        const text = typeof button.textContent === 'string' ? button.textContent.trim() : ''
        const workspaceId = byTitle.has(text) ? byTitle.get(text) : null
        if (workspaceId === null) {
          if (button.hasAttribute('data-dws-pick')) unpaint(button, 'data-dws-pick')
          continue
        }
        /* A keyboard pick closes the menu and only changes this trigger's label, so
         * the label itself is the second signal that the sidebar has to follow. */
        const previous = button.getAttribute('data-dws-pick-title')
        if (previous !== null && previous !== text) scheduleReveal(workspaceId)
        setAttr(button, 'data-dws-pick-title', text)
        paint(button, 'data-dws-pick', effectiveEntry(workspaceId))
        ensureDot(button)
      }
    }
    /* The chat window has no seat for a Project badge, so the last turn-tail row
     * (the one above the composer) carries one; the row is React-owned as well. */
    function lastTurnAnchor() {
      const tails = document.querySelectorAll('[data-chat-flow-kind="turn-tail"]')
      if (tails.length > 0) {
        const last = tails[tails.length - 1]
        const end = last.querySelector('[data-clock="end"]')
        if (end !== null) return end
        const rows = last.querySelectorAll('[class*="_actions"]')
        if (rows.length > 0) return rows[rows.length - 1]
      }
      const turns = document.querySelectorAll('[data-chat-turn]')
      for (let i = turns.length - 1; i >= 0; i -= 1) {
        const start = turns[i].querySelector('[data-clock="start"]')
        if (start !== null) return start
      }
      return null
    }

    function syncTurnChip() {
      const workspaceId = activeWorkspaceId()
      let keep = null
      if (workspaceId !== null) {
        const anchor = lastTurnAnchor()
        if (anchor !== null) {
          let chip = anchor.querySelector('[data-dws-turn-chip]')
          if (chip === null) {
            chip = document.createElement('span')
            chip.className = 'dws-chip dws-turnChip'
            chip.setAttribute('data-dws-turn-chip', '1')
            anchor.appendChild(chip)
          }
          const entry = effectiveEntry(workspaceId)
          const title = titleOfWorkspace(workspaceId) || workspaceId
          const glyph = entry.icon !== null ? entry.icon : '●'
          const key = [workspaceId, glyph, title, entry.color].join('\u0000')
          if (chip.getAttribute('data-dws-key') !== key) {
            chip.setAttribute('data-dws-key', key)
            while (chip.firstChild !== null) chip.removeChild(chip.firstChild)
            const mark = document.createElement('span')
            mark.className = 'dws-chipGlyph'
            mark.setAttribute('aria-hidden', 'true')
            mark.textContent = glyph
            const label = document.createElement('span')
            label.className = 'dws-chipLabel'
            label.textContent = title
            chip.appendChild(mark)
            chip.appendChild(label)
          }
          setVar(chip, '--dws-accent', entry.color)
          setVar(chip, '--dws-accent-soft', colorToSoft(entry.color))
          setVar(chip, '--dws-accent-line', lineOf(entry.color, false))
          chip.setAttribute('title', title)
          keep = chip
        }
      }
      for (const chip of document.querySelectorAll('[data-dws-turn-chip]')) {
        if (chip !== keep) chip.remove()
      }
    }

    /* The composer toolbar has one empty seat between the mode chips and the model
     * selector; the active project sits there with the same colour and glyph. */
    const INPUT_SLOT = '[data-slot="conversation.input.left"]'
    const COMPACT_WIDTH = 470
    const composerWidths = new WeakMap()
    let composerObserver = null
    let composerWidthsDirty = true
    function ensureComposerObserver() {
      if (composerObserver !== null || typeof window.ResizeObserver !== 'function') return
      composerObserver = new window.ResizeObserver((entries) => {
        for (const entry of entries) {
          const card = entry.target
          const width = entry.contentRect === undefined ? 0 : entry.contentRect.width
          composerWidths.set(card, width)
          const box = card.querySelector(INPUT_SLOT)
          const chip = box === null ? null : box.querySelector('[data-dws-input-chip]')
          if (chip !== null) chip.classList.toggle('dws-inputChipCompact', width > 0 && width < COMPACT_WIDTH)
        }
      })
    }
    const observedComposerCards = new WeakSet()
    /* Narrowness comes from the observer, never from a layout read inside a
     * decoration pass: clientWidth there forces a synchronous layout, which used to
     * dominate the whole pass during a session switch. */
    function composerCompactOf(box) {
      const card = box.closest('[data-composer-card]')
      if (card === null) return false
      ensureComposerObserver()
      if (composerObserver !== null) {
        if (!observedComposerCards.has(card)) {
          observedComposerCards.add(card)
          composerObserver.observe(card)
        }
        const width = composerWidths.get(card)
        return width !== undefined && width > 0 && width < COMPACT_WIDTH
      }
      if (composerWidthsDirty) {
        composerWidthsDirty = false
        composerWidths.set(card, card.clientWidth)
      }
      const width = composerWidths.get(card)
      return width !== undefined && width > 0 && width < COMPACT_WIDTH
    }
    function inputChip(box, workspaceId) {
      let chip = box.querySelector('[data-dws-input-chip]')
      if (chip === null) {
        chip = document.createElement('button')
        chip.type = 'button'
        chip.className = 'dws-chip dws-inputChip'
        chip.setAttribute('data-dws-input-chip', '1')
        box.appendChild(chip)
      }
      /* The toolbar wraps onto a second line when the conversation pane is narrow;
       * the chip keeps its colour there and drops the title instead. */
      const compact = composerCompactOf(box)
      if (chip.classList.contains('dws-inputChipCompact') !== compact) {
        chip.classList.toggle('dws-inputChipCompact', compact)
      }
      const entry = effectiveEntry(workspaceId)
      const title = titleOfWorkspace(workspaceId) || workspaceId
      const glyph = entry.icon !== null ? entry.icon : '●'
      const key = [workspaceId, glyph, title, entry.color].join('\u0000')
      if (chip.getAttribute('data-dws-key') !== key) {
        chip.setAttribute('data-dws-key', key)
        while (chip.firstChild !== null) chip.removeChild(chip.firstChild)
        const mark = document.createElement('span')
        mark.className = 'dws-chipGlyph'
        mark.setAttribute('aria-hidden', 'true')
        mark.textContent = glyph
        const label = document.createElement('span')
        label.className = 'dws-chipLabel'
        label.textContent = title
        chip.appendChild(mark)
        chip.appendChild(label)
      }
      chip.setAttribute('data-dws-workspace', workspaceId)
      setVar(chip, '--dws-accent', entry.color)
      setVar(chip, '--dws-accent-soft', colorToSoft(entry.color))
      setVar(chip, '--dws-accent-line', lineOf(entry.color, false))
      chip.setAttribute('title', translate('switchMenu') + ' · ' + title)
      chip.setAttribute('aria-label', translate('switchMenu') + ' · ' + title)
      chip.setAttribute('aria-haspopup', 'menu')
      if (!chip.hasAttribute('aria-expanded')) chip.setAttribute('aria-expanded', 'false')
      return chip
    }
    function syncInputChip() {
      const workspaceId = activeWorkspaceId()
      const boxes = document.querySelectorAll(INPUT_SLOT)
      for (const box of boxes) {
        if (workspaceId === null) {
          const stale = box.querySelector('[data-dws-input-chip]')
          if (stale !== null) stale.remove()
          continue
        }
        inputChip(box, workspaceId)
      }
      for (const chip of document.querySelectorAll('[data-dws-input-chip]')) {
        if (chip.closest(INPUT_SLOT) === null) chip.remove()
      }
    }

    /* ------------------------------------------------------- project switcher */
    /* A conversation keeps the project it was created in, and DSH offers no seat
     * for another project inside an open one; the composer chip therefore becomes
     * the switcher. Picking a project presses that project's own "new chat" button
     * in the sidebar, i.e. exactly the startSession() path DSH itself uses. */
    let switcher = null
    function switcherItem(workspaceId, active) {
      const entry = effectiveEntry(workspaceId)
      const title = titleOfWorkspace(workspaceId) || workspaceId
      const item = document.createElement('button')
      item.type = 'button'
      item.className = 'dws-switcherItem'
      item.setAttribute('role', 'menuitem')
      item.setAttribute('data-dws-switch-id', workspaceId)
      item.setAttribute('aria-current', active ? 'true' : 'false')
      item.setAttribute('title', active ? translate('switchCurrent') + ' · ' + title : title)
      const glyph = document.createElement('span')
      glyph.className = 'dws-switcherGlyph'
      glyph.setAttribute('aria-hidden', 'true')
      glyph.textContent = entry.icon !== null ? entry.icon : '●'
      const name = document.createElement('span')
      name.className = 'dws-switcherName'
      name.textContent = title
      const mark = document.createElement('span')
      mark.className = 'dws-switcherMark'
      mark.setAttribute('aria-hidden', 'true')
      mark.textContent = active ? '✓' : ''
      item.appendChild(glyph)
      item.appendChild(name)
      item.appendChild(mark)
      setVar(item, '--dws-accent', entry.color)
      setVar(item, '--dws-accent-soft', colorToSoft(entry.color))
      setVar(item, '--dws-accent-line', lineOf(entry.color, false))
      setVar(item, '--dws-item-bg', itemTintOf(entry.color, false))
      setVar(item, '--dws-item-bg-strong', itemTintOf(entry.color, true))
      /* The row and its ＋ sit side by side so pressing ＋ cannot be mistaken for
       * opening the conversation: the row goes to the latest one, ＋ starts a new
       * session in that same project. */
      const wrap = document.createElement('div')
      wrap.className = 'dws-switcherRow'
      wrap.setAttribute('data-dws-switch-row', workspaceId)
      wrap.appendChild(item)
      const add = document.createElement('button')
      add.type = 'button'
      add.className = 'dws-switcherNew'
      add.setAttribute('data-dws-switch-new', workspaceId)
      add.setAttribute('aria-label', translate('newSession') + ' · ' + title)
      add.setAttribute('title', translate('newSession') + ' · ' + title)
      add.textContent = '＋'
      setVar(add, '--dws-accent', entry.color)
      setVar(add, '--dws-accent-soft', colorToSoft(entry.color))
      setVar(add, '--dws-accent-line', lineOf(entry.color, false))
      setVar(add, '--dws-item-bg', itemTintOf(entry.color, false))
      setVar(add, '--dws-item-bg-strong', itemTintOf(entry.color, true))
      wrap.appendChild(add)
      return wrap
    }
    /* The composer sits at the bottom edge, so the list opens upwards unless the
     * chip has no room above it. */
    function positionSwitcher() {
      if (switcher === null) return
      const chip = switcher.chip
      const root = switcher.root
      if (!chip.isConnected) return
      const anchor = chip.getBoundingClientRect()
      const box = root.getBoundingClientRect()
      const gap = 6
      let left = anchor.left
      if (left + box.width > window.innerWidth - 8) left = window.innerWidth - box.width - 8
      if (left < 8) left = 8
      let top = anchor.top - box.height - gap
      if (top + box.height > window.innerHeight - 8 || top < 8) {
        const below = anchor.bottom + gap
        top = below + box.height > window.innerHeight - 8 ? Math.max(8, anchor.top - box.height - gap) : below
      }
      root.style.left = Math.round(left) + 'px'
      root.style.top = Math.round(top) + 'px'
    }
    function openSwitcher(chip) {
      /* Titles are looked up per project while the list is built; reuse one scan. */
      const stash = workspaceIndexCache
      workspaceIndexCache = workspaceIndex()
      try {
      closeSwitcher(false)
      const activeId = chip.getAttribute('data-dws-workspace')
      const root = document.createElement('div')
      root.className = 'dws-switcher'
      root.setAttribute('data-dws-switcher', '1')
      root.setAttribute('role', 'menu')
      root.setAttribute('aria-label', translate('switchMenu'))
      /* Match the theme's own glass material, which is not exposed as a token. */
      const dark = isDarkTheme()
      root.style.setProperty('--dws-surface', dark ? 'rgba(48,49,54,.86)' : 'rgba(250,250,252,.9)')
      root.style.setProperty('--dws-hover', dark ? 'rgba(255,255,255,.08)' : 'rgba(17,24,39,.07)')
      const head = document.createElement('div')
      head.className = 'dws-switcherHead'
      head.textContent = translate('switchMenu')
      root.appendChild(head)
      const list = document.createElement('div')
      list.className = 'dws-switcherList'
      const seen = new Set()
      let current = null
      for (const row of workspaceRows()) {
        const workspaceId = rowWorkspaceId(row)
        if (workspaceId === null || seen.has(workspaceId)) continue
        seen.add(workspaceId)
        const wrap = switcherItem(workspaceId, workspaceId === activeId)
        const button = wrap.querySelector('[data-dws-switch-id]')
        if (workspaceId === activeId) current = button
        list.appendChild(wrap)
      }
      if (list.childElementCount === 0) {
        /* No sidebar row to read from: keep the old jump instead of an empty list. */
        if (typeof activeId === 'string' && activeId !== '') scheduleReveal(activeId, false)
        return
      }
      root.appendChild(list)
      const hint = document.createElement('div')
      hint.className = 'dws-switcherHint'
      hint.textContent = translate('switchHint')
      root.appendChild(hint)
      document.body.appendChild(root)
      switcher = { root, chip }
      chip.setAttribute('aria-expanded', 'true')
      positionSwitcher()
      const focus = current !== null ? current : list.querySelector('[data-dws-switch-id]')
      if (focus !== null && typeof focus.focus === 'function') {
        try { focus.focus() } catch (error) { /* readonly */ }
      }
      } finally {
        workspaceIndexCache = stash
      }
    }
    function closeSwitcher(focusBack) {
      if (switcher === null) return
      const root = switcher.root
      const chip = switcher.chip
      switcher = null
      root.remove()
      if (chip !== null && typeof chip.setAttribute === 'function') chip.setAttribute('aria-expanded', 'false')
      if (focusBack === true && chip !== null && chip.isConnected && typeof chip.focus === 'function') {
        try { chip.focus() } catch (error) { /* gone */ }
      }
    }
    /* The row button is the only supported way to open a conversation in another
     * project from here; its icon name is the stable part, the label is localised. */
    function newChatButtonOf(row) {
      for (const button of row.querySelectorAll('button')) {
        if (button.querySelector('svg[data-icon^="dsw-icon-new-chat"]') !== null) return button
      }
      return null
    }
    /* Picking a project should land the user *in* that project, not on an empty
     * page: enter its most recent conversation, which is the first session row
     * of the block the sidebar keeps for that project. */
    function latestSessionRowOf(workspaceId) {
      const row = workspaceRowById(workspaceId)
      const group = row === null ? null : row.closest('[data-dws-group]')
      if (group === null) return null
      /* Only the project's own sessions: a nested project block below it also
       * holds session rows, and entering one of those would land in the wrong
       * project. */
      for (const node of group.querySelectorAll('[data-row-key]')) {
        if (node.closest('[data-dws-group]') !== group) continue
        if (node.getAttribute('data-row-key').indexOf('session:') === 0) return node
      }
      return null
    }
    function switchToWorkspace(workspaceId) {
      if (typeof workspaceId !== 'string' || workspaceId === '') return false
      const row = workspaceRowById(workspaceId)
      const button = row === null ? null : newChatButtonOf(row)
      if (button === null) return false
      button.click()
      return true
    }
    function pickWorkspace(workspaceId) {
      if (typeof workspaceId !== 'string' || workspaceId === '') return
      if (workspaceId === activeWorkspaceId()) {
        scheduleReveal(workspaceId, false)
        return
      }
      const session = latestSessionRowOf(workspaceId)
      if (session !== null) {
        session.click()
        scheduleReveal(workspaceId)
        return
      }
      /* A project without any conversation yet: open one, the way the project
       * row's own + button does. */
      if (switchToWorkspace(workspaceId)) {
        scheduleReveal(workspaceId)
        return
      }
      scheduleReveal(workspaceId, false)
    }
    /* The row and its + button mean different things: the row lands on the most
     * recent conversation, the button always opens a fresh one. */
    function startNewSessionIn(workspaceId) {
      if (typeof workspaceId !== 'string' || workspaceId === '') return
      if (switchToWorkspace(workspaceId)) {
        scheduleReveal(workspaceId)
        return
      }
      scheduleReveal(workspaceId, false)
    }

    /* ------------------------------------------------------------- dialog UI */
    function Badge({ entry, size, className }) {
      const icon = typeof entry.icon === 'string' ? entry.icon : null
      const color = typeof entry.color === 'string' ? entry.color : null
      const style = {
        width: size + 'px',
        height: size + 'px',
        borderRadius: '6px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: Math.round(size / 2) + 'px',
        lineHeight: '1',
        color: color !== null ? color : 'var(--dsw-alias-link, #4C8DFF)',
        background: colorToSoft(color),
      }
      if (icon !== null && color !== null) style.boxShadow = '0 0 0 1.5px ' + color
      return h('span', { className: className, style, 'aria-hidden': 'true' }, icon !== null ? icon : '●')
    }

    function DialogCard({ payload }) {
      const entry = effectiveEntry(payload.workspaceId)
      const apply = (patch) => {
        updateEntry(payload.workspaceId, patch)
        scheduleSync()
      }
      const iconCell = (icon) =>
        h('button', {
          type: 'button',
          key: icon,
          className: 'dws-cell',
          'aria-pressed': entry.icon === icon ? 'true' : 'false',
          'aria-label': translate('iconOption') + ' ' + icon,
          onClick: () => apply({ icon: entry.icon === icon ? null : icon }),
        }, icon)
      const colorCell = (color) =>
        h('button', {
          type: 'button',
          key: color.id,
          className: 'dws-dot',
          'aria-pressed': entry.color === color.value ? 'true' : 'false',
          'aria-label': translate('color.' + color.id),
          title: translate('color.' + color.id),
          style: { background: color.value, color: color.value },
          onClick: () => apply({ color: entry.color === color.value ? null : color.value }),
        })
      return h('div', {
        className: 'dws-card',
        tabIndex: -1,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': translate('title'),
        style: entry.color ? { '--dws-accent': entry.color, '--dws-on-accent': luminanceOf(entry.color) > 0.55 ? '#101418' : '#ffffff' } : undefined,
        onClick: event => event.stopPropagation(),
      },
      h('div', { className: 'dws-head' },
        h('h2', { className: 'dws-title' }, translate('title')),
        h('p', { className: 'dws-sub' }, payload.displayTitle || payload.workspaceId),
      ),
      h('div', { className: 'dws-label' }, translate('icon')),
      h('div', { className: 'dws-grid' }, withCurrentIcon(entry.icon).map(iconCell)),
      h('div', { className: 'dws-label' }, translate('color')),
      h('div', { className: 'dws-cells' }, COLORS.map(colorCell)),
      h('div', { className: 'dws-preview' },
        h(Badge, { entry, size: 22, className: 'dws-previewBadge' }),
        h('span', { className: 'dws-previewText' }, payload.displayTitle || payload.workspaceId),
      ),
      h('p', { className: 'dws-hint' }, translate('hint')),
      h('div', { className: 'dws-foot' },
        h('button', {
          type: 'button',
          className: 'dws-btn',
          onClick: () => apply({ icon: null, color: null }),
        }, translate('reset')),
        h('button', {
          type: 'button',
          className: 'dws-btn dws-btnPrimary',
          onClick: closeDialog,
        }, translate('done')),
      ))
    }

    function Overlay() {
      const [, bump] = React.useState(0)
      React.useEffect(() => {
        const off = subscribe(() => bump(value => value + 1))
        return off
      }, [])
      const current = dialog
      React.useEffect(() => {
        if (current === null) return undefined
        const card = document.querySelector('.dws-card')
        if (card !== null && typeof card.focus === 'function') card.focus()
        const onKey = event => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            closeDialog()
            return
          }
          if (event.key !== 'Tab') return
          const dialogCard = document.querySelector('.dws-card')
          if (dialogCard === null) return
          const focusables = dialogCard.querySelectorAll('button, [href], input, select, textarea')
          if (focusables.length === 0) return
          const first = focusables[0]
          const last = focusables[focusables.length - 1]
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first.focus()
          }
        }
        document.addEventListener('keydown', onKey, true)
        return () => document.removeEventListener('keydown', onKey, true)
      }, [current])
      const children = []
      if (current !== null) {
        children.push(h('div', {
          key: 'backdrop',
          className: 'dws-backdrop',
          style: { pointerEvents: 'auto' },
          onClick: closeDialog,
        }, h(DialogCard, { payload: current })))
      }
      return h('div', { className: 'dws-root', style: { pointerEvents: 'none' } }, children)
    }

    /* A seat-rendered chip for the Session header: it names the Project the open
     * Session belongs to, in that Project's colour. */
    function ProjectChip(props) {
      const [, bump] = React.useState(0)
      React.useEffect(() => {
        const off = subscribe(() => bump(value => value + 1))
        return off
      }, [])
      const sessionId = props !== null && typeof props === 'object' ? props.decorSessionId : null
      const useWorkspaces = props !== null && typeof props === 'object' ? props.useWorkspaces : null
      if (typeof sessionId !== 'string' || sessionId === '' || typeof useWorkspaces !== 'function') return null
      let view = null
      try {
        const snapshot = useWorkspaces(state => state)
        const items = snapshot !== null && Array.isArray(snapshot.items) ? snapshot.items : []
        for (const item of items) {
          if (item === null || !Array.isArray(item.sessionIds)) continue
          if (item.sessionIds.indexOf(sessionId) === -1) continue
          view = item
          break
        }
      } catch (error) {
        warn(error, 'session chip')
      }
      if (view === null) return null
      const entry = effectiveEntry(view.workspaceId)
      const title = typeof view.title === 'string' && view.title !== '' ? view.title : String(view.workspaceId)
      const path = typeof view.path === 'string' && view.path !== '' ? view.path : undefined
      return h('span', {
        className: 'dws-chip',
        'data-dws-session-chip': '1',
        title: path === undefined ? title : path,
        style: {
          color: entry.color,
          backgroundColor: colorToSoft(entry.color),
          borderColor: lineOf(entry.color, false),
        },
      },
      h('span', { className: 'dws-chipGlyph', 'aria-hidden': 'true' }, entry.icon !== null ? entry.icon : '●'),
      h('span', { className: 'dws-chipLabel' }, title))
    }

    /* ---------------------------------------------------------- style + DOM */
    function installStyle(tagId) {
      const existing = Array.from(document.querySelectorAll('style[data-plugin-css="' + tagId + '"]'))
      for (const stale of existing.slice(1)) stale.remove()
      let style = existing.length > 0 ? existing[0] : null
      if (style === null) {
        style = document.createElement('style')
        style.setAttribute('data-plugin-css', tagId)
        document.head.appendChild(style)
      }
      style.dataset.plugin = 'dsh-workspace-decor'
      if (style.textContent !== CSS) style.textContent = CSS
      return style
    }

    /* A live pass only has to follow the sidebar, the composer, an open menu and
     * the chat's flow frames; everything else in the page mutates far more often
     * (spinner styles alone used to wake a full pass on every frame). */
    function inLiveScope(el) {
      return el.closest(SIDEBAR_SCOPE) !== null
        || el.closest(INPUT_SLOT) !== null
        || el.closest('[data-composer-card]') !== null
        || el.closest('[role="menu"]') !== null
    }
    function isOwnDecoration(el) {
      return el.closest('.dws-switcher, .dws-root') !== null
        || el.hasAttribute('data-dws-turn-chip')
        || el.hasAttribute('data-dws-input-chip')
        || el.hasAttribute('data-dws-menu-item')
        || el.hasAttribute('data-dws-pick')
    }
    function addedNodeMatters(node) {
      if (node === null || node.nodeType !== 1) return false
      if (node.matches('[role="menu"]') || node.matches('[data-chat-flow]')) return true
      const first = node.firstElementChild
      return first !== null && first.matches('[role="menu"]')
    }
    function relevantRecord(record) {
      const target = record.target
      const el = target.nodeType === 1 ? target : target.parentElement
      if (el === null) return false
      if (record.type === 'attributes') {
        const name = record.attributeName
        /* A decoration pass writes custom properties itself; those and any other
         * animated style are not signals. */
        if (name === 'style') return false
        if (name === 'class' && isOwnDecoration(el)) return false
        return inLiveScope(el)
      }
      if (record.type !== 'childList' || isOwnDecoration(el)) return false
      if (inLiveScope(el)) return true
      for (let index = 0; index < record.addedNodes.length; index += 1) {
        if (addedNodeMatters(record.addedNodes[index])) return true
      }
      return false
    }

    function attachObserver() {
      const observer = new window.MutationObserver((records) => {
        /* One relevant record is enough to schedule a pass; irrelevant traffic
         * (the host animates a style attribute on every frame) never wakes sync. */
        for (let index = 0; index < records.length; index += 1) {
          if (relevantRecord(records[index])) {
            scheduleSync()
            return
          }
        }
      })
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'data-row-key', 'style'],
      })
      return observer
    }

    function teardownDom() {
      closeSwitcher(false)
      if (syncFrame !== 0) {
        window.cancelAnimationFrame(syncFrame)
        syncFrame = 0
      }
      for (const row of workspaceRows()) {
        dropAttr(row, 'data-dws-row')
        dropAttr(row, 'data-dws-active')
        dropAttr(row, 'data-dws-auto')
        row.style.removeProperty('--dws-accent')
        row.style.removeProperty('--dws-accent-soft')
        const folder = folderSpan(row)
        if (folder !== null) {
          dropAttr(folder, 'data-dws-glyph')
          dropAttr(folder, 'data-dws-ring')
        }
      }
      for (const section of groupSections()) {
        dropAttr(section, 'data-dws-group')
        dropAttr(section, 'data-dws-group-active')
        section.style.removeProperty('--dws-group-tint')
        section.style.removeProperty('--dws-group-line')
        section.style.removeProperty('--dws-group-select')
      }
      for (const item of document.querySelectorAll('[data-dws-menu-item]')) unpaint(item, 'data-dws-menu-item')
      for (const item of document.querySelectorAll('[data-dws-menu-id]')) dropAttr(item, 'data-dws-menu-id')
      for (const button of document.querySelectorAll('[data-dws-pick]')) unpaint(button, 'data-dws-pick')
      for (const button of document.querySelectorAll('[data-dws-pick-title]')) dropAttr(button, 'data-dws-pick-title')
      for (const chip of document.querySelectorAll('[data-dws-turn-chip]')) chip.remove()
      for (const chip of document.querySelectorAll('[data-dws-input-chip]')) chip.remove()
    }

    const en = {
      title: 'Project icon & color',
      menu: 'Icon & color',
      switchMenu: 'Projects',
      switchCurrent: 'Current project',
      switchHint: 'Click a project to open its most recent conversation; click + to start a new one.',
      newSession: 'New conversation',
      jump: 'Show in the sidebar',
      icon: 'Icon',
      color: 'Color',
      iconOption: 'Icon option',
      reset: 'Reset',
      done: 'Done',
      hint: 'Every project gets a colour automatically; pick an icon or another colour to override it. The session block of every project in the sidebar is tinted with that colour. Stored on this machine only.',
      'color.blue': 'Blue',
      'color.cyan': 'Cyan',
      'color.teal': 'Teal',
      'color.green': 'Green',
      'color.lime': 'Lime',
      'color.amber': 'Amber',
      'color.orange': 'Orange',
      'color.red': 'Red',
      'color.pink': 'Pink',
      'color.grape': 'Grape',
      'color.violet': 'Violet',
      'color.slate': 'Slate',
    }
    const zh = {
      title: '项目图标与颜色',
      menu: '图标与颜色',
      switchMenu: '切换项目组',
      switchCurrent: '当前项目',
      switchHint: '点项目进入它的最新会话；点 ＋ 新建会话',
      newSession: '新建会话',
      jump: '在左侧定位该项目',
      icon: '图标',
      color: '颜色',
      iconOption: '图标选项',
      reset: '恢复默认',
      done: '完成',
      hint: '每个项目都会自动分到一个颜色，也可以换图标或换颜色。侧栏里每个项目的会话区域会用它自己的颜色淡淡着色。只保存在这台电脑上。',
      'color.blue': '蓝',
      'color.cyan': '青',
      'color.teal': '蓝绿',
      'color.green': '绿',
      'color.lime': '黄绿',
      'color.amber': '琥珀',
      'color.orange': '橙',
      'color.red': '红',
      'color.pink': '粉',
      'color.grape': '葡萄紫',
      'color.violet': '紫罗兰',
      'color.slate': '灰',
    }

    const ja = {
      title: 'プロジェクトのアイコンと色',
      menu: 'アイコンと色',
      switchMenu: 'プロジェクトを切り替え',
      switchCurrent: '現在のプロジェクト',
      switchHint: '行を押すと最新の会話、＋ を押すと新しい会話を開きます',
      newSession: '新しい会話',
      jump: 'サイドバーでこの位置に移動',
      icon: 'アイコン',
      color: '色',
      iconOption: 'アイコンの選択肢',
      reset: 'リセット',
      done: '完了',
      hint: '各プロジェクトには自動で色が割り当てられます。アイコンや色はここで変更できます。サイドバーでは各プロジェクトのセッション欄がその色で淡く着色されます。この端末のブラウザにのみ保存されます。',
    }
    const es = {
      title: 'Icono y color del proyecto',
      menu: 'Icono y color',
      switchMenu: 'Proyectos',
      switchCurrent: 'Proyecto actual',
      switchHint: 'Pulsa un proyecto para abrir su conversación más reciente; pulsa + para una nueva.',
      newSession: 'Nueva conversación',
      jump: 'Ver en la barra lateral',
      icon: 'Icono',
      color: 'Color',
      iconOption: 'Opción de icono',
      reset: 'Restablecer',
      done: 'Listo',
      hint: 'Cada proyecto recibe un color automáticamente; puedes cambiarlo o elegir un icono. En la barra lateral, la zona de sesiones de cada proyecto se tiñe con ese color. Se guarda solo en este equipo.',
    }
    const fr = {
      title: 'Icône et couleur du projet',
      menu: 'Icône et couleur',
      switchMenu: 'Projets',
      switchCurrent: 'Projet actuel',
      switchHint: 'Cliquez sur un projet pour ouvrir sa conversation la plus récente, ou sur + pour en créer une.',
      newSession: 'Nouvelle conversation',
      jump: 'Afficher dans la barre latérale',
      icon: 'Icône',
      color: 'Couleur',
      iconOption: 'Choix d’icône',
      reset: 'Réinitialiser',
      done: 'Terminé',
      hint: 'Chaque projet reçoit une couleur automatiquement ; vous pouvez la changer ou choisir une icône. Dans la barre latérale, la zone de sessions de chaque projet est teintée de cette couleur. Enregistré uniquement sur cette machine.',
    }
    const de = {
      title: 'Projektsymbol und Farbe',
      menu: 'Symbol und Farbe',
      switchMenu: 'Projekte',
      switchCurrent: 'Aktuelles Projekt',
      switchHint: 'Klicken Sie ein Projekt für die letzte Unterhaltung an, oder + für eine neue.',
      newSession: 'Neue Unterhaltung',
      jump: 'In der Seitenleiste zeigen',
      icon: 'Symbol',
      color: 'Farbe',
      iconOption: 'Symboloption',
      reset: 'Zurücksetzen',
      done: 'Fertig',
      hint: 'Jedes Projekt bekommt automatisch eine Farbe; Symbol oder Farbe lassen sich hier ändern. In der Seitenleiste wird der Sitzungsbereich jedes Projekts in dieser Farbe getönt. Nur lokal auf diesem Rechner gespeichert.',
    }
    const ru = {
      title: 'Значок и цвет проекта',
      menu: 'Значок и цвет',
      switchMenu: 'Проекты',
      switchCurrent: 'Текущий проект',
      switchHint: 'Нажмите проект, чтобы открыть последнюю беседу, или + — для новой.',
      newSession: 'Новый диалог',
      jump: 'Показать в боковой панели',
      icon: 'Значок',
      color: 'Цвет',
      iconOption: 'Вариант значка',
      reset: 'Сбросить',
      done: 'Готово',
      hint: 'Каждому проекту автоматически назначается цвет; здесь можно выбрать значок или другой цвет. В боковой панели область сессий каждого проекта подкрашивается этим цветом. Хранится только на этом устройстве.',
    }
    const pt = {
      title: 'Ícone e cor do projeto',
      menu: 'Ícone e cor',
      switchMenu: 'Projetos',
      switchCurrent: 'Projeto atual',
      switchHint: 'Clique num projeto para abrir a conversa mais recente; clique em + para uma nova.',
      newSession: 'Nova conversa',
      jump: 'Mostrar na barra lateral',
      icon: 'Ícone',
      color: 'Cor',
      iconOption: 'Opção de ícone',
      reset: 'Redefinir',
      done: 'Concluído',
      hint: 'Cada projeto recebe uma cor automaticamente; escolha um ícone ou outra cor. Na barra lateral, a área de sessões de cada projeto é tingida com essa cor. Salvo apenas nesta máquina.',
    }
    const colorNames = COLORS.reduce((acc, color) => {
      acc['color.' + color.id] = color.id.charAt(0).toUpperCase() + color.id.slice(1)
      return acc
    }, {})

    function warn(error, label) {
      if (typeof console !== 'undefined') console.warn('[workspace-decor] ' + label, error)
    }
    function safe(label, fn) {
      try { return fn() } catch (error) { warn(error, label) }
    }

    function apply(ctx) {
      const locale = ctx.locale
      const t = locale && typeof locale.bind === 'function'
        ? locale.bind(NS)
        : function (key) { return key }
      translate = t
      ctx.effect(() => (locale ? locale.register(NS, {
        en,
        zh,
        ja: { ...ja, ...colorNames },
        es: { ...es, ...colorNames },
        fr: { ...fr, ...colorNames },
        de: { ...de, ...colorNames },
        ru: { ...ru, ...colorNames },
        pt: { ...pt, ...colorNames },
      }) : null), 'workspace-decor: strings')
      ctx.effect(() => {
        const style = installStyle('dsh-workspace-decor/decor.css')
        const observer = attachObserver()
        const onClick = (event) => {
          if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          if (typeof event.target.closest === 'function') {
            const picked = event.target.closest('[data-dws-menu-item]')
            if (picked !== null) {
              let pickedId = picked.getAttribute('data-dws-menu-id')
              if (typeof pickedId !== 'string' || pickedId === '') {
                const label = pickLabelOf(picked)
                const map = workspaceByTitle()
                pickedId = label !== null && map.has(label) ? map.get(label) : null
              }
              scheduleReveal(pickedId)
            }
            const pickedSwitch = event.target.closest('[data-dws-switch-id]')
            if (pickedSwitch !== null) {
              event.preventDefault()
              event.stopPropagation()
              const nextId = pickedSwitch.getAttribute('data-dws-switch-id')
              closeSwitcher(false)
              pickWorkspace(nextId)
              return
            }
            const pickedNew = event.target.closest('[data-dws-switch-new]')
            if (pickedNew !== null) {
              event.preventDefault()
              event.stopPropagation()
              const nextId = pickedNew.getAttribute('data-dws-switch-new')
              closeSwitcher(false)
              startNewSessionIn(nextId)
              return
            }
            const chip = event.target.closest('[data-dws-input-chip]')
            if (chip !== null) {
              event.preventDefault()
              event.stopPropagation()
              if (switcher === null) openSwitcher(chip)
              else closeSwitcher(true)
              return
            }
            if (switcher !== null && event.target.closest('[data-dws-switcher]') === null) {
              closeSwitcher(false)
            }
          }
          const node = typeof event.target.closest === 'function' ? event.target.closest('[data-dws-glyph]') : null
          if (node === null) return
          const row = node.parentElement === null ? null : node.parentElement.closest('[data-row-key]')
          if (row === null) return
          const workspaceId = rowWorkspaceId(row)
          if (workspaceId === null) return
          const title = row.querySelector('[class*="_title"]')
          event.preventDefault()
          event.stopPropagation()
          openDialog({ workspaceId, displayTitle: title === null ? undefined : title.textContent })
        }
        document.addEventListener('click', onClick, true)
        const stepSwitcherFocus = (delta) => {
          const items = Array.prototype.slice.call(switcher.root.querySelectorAll('[data-dws-switch-id]'))
          if (items.length === 0) return
          const index = items.indexOf(document.activeElement)
          const next = index < 0 ? 0 : (index + delta + items.length) % items.length
          const item = items[next]
          if (item === undefined) return
          try { item.focus() } catch (error) { /* readonly */ }
        }
        const onKeyDown = (event) => {
          if (switcher === null) return
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            closeSwitcher(true)
            return
          }
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
          event.preventDefault()
          event.stopPropagation()
          stepSwitcherFocus(event.key === 'ArrowDown' ? 1 : -1)
        }
        /* The popover is anchored to the chip, so a scroll does not move it:
         * keep it open and re-place it, and only close once the chip itself
         * has been scrolled away. (Closing on any scroll used to dismiss the
         * menu the moment the chip's own click scrolled it into view.) */
        const onDismiss = () => {
          if (switcher === null) return
          const chip = switcher.chip
          const box = chip === null || !chip.isConnected ? null : chip.getBoundingClientRect()
          if (box === null || box.bottom < 0 || box.top > (window.innerHeight || 0)) {
            closeSwitcher(false)
            return
          }
          positionSwitcher()
        }
        /* Width-keyed fallback for the composer chip: without ResizeObserver the
         * size is measured once per resize instead of once per decoration pass. */
        const onResize = () => {
          composerWidthsDirty = true
          scheduleSync()
        }
        document.addEventListener('keydown', onKeyDown, true)
        window.addEventListener('scroll', onDismiss, true)
        window.addEventListener('resize', onDismiss)
        window.addEventListener('resize', onResize)
        scheduleSync()
        const offTheme = ctx.on('theme/change', () => {
          scheduleSync()
        })
        return () => {
          document.removeEventListener('click', onClick, true)
          document.removeEventListener('keydown', onKeyDown, true)
          window.removeEventListener('scroll', onDismiss, true)
          window.removeEventListener('resize', onDismiss)
          window.removeEventListener('resize', onResize)
          observer.disconnect()
          offTheme()
          teardownDom()
          style.remove()
        }
      }, 'workspace-decor: row decoration')
      ctx.effect(() => safe('menu icon', () => ctx.slots.inject('contextMenu.icon', function* () {
        yield ctx.slots.register({ name: 'contextMenu.icon', key: 'workspace.decor' }, () =>
          h('svg', {
            width: 16,
            height: 16,
            viewBox: '0 0 16 16',
            fill: 'none',
            'aria-hidden': 'true',
          },
          h('path', { d: 'M2.5 4.5h4l1 1.5h6v7h-11z', stroke: 'currentColor', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }),
          h('circle', { cx: 6, cy: 9, r: 1.1, fill: 'currentColor' }),
          h('circle', { cx: 9.6, cy: 9, r: 1.1, fill: 'currentColor' }),
          h('circle', { cx: 12.4, cy: 9, r: 1.1, fill: 'currentColor' })))
      })), 'workspace-decor: menu icon')
      ctx.effect(() => safe('context menu', () => ctx.contextMenus.register({
        id: 'workspace.decor',
        target: 'workspace',
        order: 180,
        resolve: ({ workspaceId, displayTitle }) => [{
          id: 'decor',
          label: t('menu'),
          icon: { key: 'workspace.decor' },
          run: () => openDialog({ workspaceId, displayTitle }),
        }],
      })), 'workspace-decor: context menu')
      ctx.effect(() => safe('session chip', () => ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
        name: 'conversation.session.header.utilities',
        id: 'workspace-decor.session-chip',
        order: -100,
        locale: NS,
        inject: sessionId => ({ decorSessionId: sessionId }),
      }, ProjectChip))), 'workspace-decor: session chip')
      ctx.effect(() => safe('overlay', () => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'workspace-decor.overlay',
        order: 90,
        locale: NS,
      }, Overlay))), 'workspace-decor: overlay')
    }

    return {
      inject: ['slots', 'contextMenus', 'locale'],
      apply,
    }
  },
})
