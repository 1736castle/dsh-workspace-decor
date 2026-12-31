/* Workspace icon + color labels, and a per-project tint on each project's session
 * block in the sidebar. Client half: no build step, loaded through the ModuleLoader. */
window.__ModuleLoader__.load({
  id: 'dsh-workspace-decor',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'workspace-decor'
    const STORAGE_KEY = 'dsh-workspace-decor.v1'
    const RELATION_KEY = 'dsh-workspace-decor.relations.v1'
    const RELATION_ORDER_KEY = 'dsh-workspace-decor.relation-order.v1'
    const RELATION_COLLAPSE_KEY = 'dsh-workspace-decor.relation-collapsed.v1'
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
      { id: 'sky', value: '#4DABF7' },
      { id: 'cyan', value: '#22B8CF' },
      { id: 'teal', value: '#12B886' },
      { id: 'mint', value: '#38D9A9' },
      { id: 'green', value: '#37B24D' },
      { id: 'forest', value: '#2B8A3E' },
      { id: 'lime', value: '#74B816' },
      { id: 'olive', value: '#94A82E' },
      { id: 'yellow', value: '#FCC419' },
      { id: 'amber', value: '#F59F00' },
      { id: 'gold', value: '#D9A441' },
      { id: 'orange', value: '#F76707' },
      { id: 'peach', value: '#FF922B' },
      { id: 'coral', value: '#FF6B6B' },
      { id: 'red', value: '#F03E3E' },
      { id: 'crimson', value: '#C92A2A' },
      { id: 'rose', value: '#F06595' },
      { id: 'pink', value: '#E64980' },
      { id: 'magenta', value: '#D6336C' },
      { id: 'grape', value: '#AE3EC9' },
      { id: 'plum', value: '#9C36B5' },
      { id: 'violet', value: '#7950F2' },
      { id: 'indigo', value: '#5F3DC4' },
      { id: 'navy', value: '#364FC7' },
      { id: 'steel', value: '#4A6FA5' },
      { id: 'brown', value: '#A9744F' },
      { id: 'sand', value: '#C2A878' },
      { id: 'slate', value: '#868E96' },
      { id: 'charcoal', value: '#495057' },
    ]
    function normalizeHex(value) {
      let text = String(value === null || value === undefined ? '' : value).trim().replace(/^#/, '')
      if (/^[0-9a-fA-F]{3}$/.test(text)) text = text.split('').map(char => char + char).join('')
      if (!/^[0-9a-fA-F]{6}$/.test(text)) return null
      return '#' + text.toUpperCase()
    }
    function mixHex(from, to, amount) {
      const parse = hex => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16))
      const a = parse(from)
      const b = parse(to)
      const channels = a.map((channel, index) => Math.round(channel + (b[index] - channel) * amount))
      return '#' + channels.map(channel => {
        const text = Math.max(0, Math.min(255, channel)).toString(16)
        return text.length === 1 ? '0' + text : text
      }).join('')
    }
    function readableTextColor(color) {
      const dark = isDarkTheme()
      const target = dark ? '#ffffff' : '#000000'
      const threshold = dark ? 0.64 : 0.38
      let result = color
      for (let step = 1; step <= 20; step += 1) {
        result = mixHex(color, target, step / 20)
        const light = luminanceOf(result)
        if (dark ? light >= threshold : light <= threshold) break
      }
      return result
    }
    function workspaceItemTitle(item) {
      if (item === null || item === undefined) return ''
      if (typeof item.title === 'string' && item.title !== '') return item.title
      return baseNameOf(item.path || '') || (typeof item.workspaceId === 'string' ? item.workspaceId : '')
    }
    function relationWorkspaceTitle(item) {
      // DSH stores the built-in workspace under the internal title
      // "default-workspace" but presents it as a localized label. Relation
      // dialogs must speak the same language as the sidebar. Current DSH
      // builds give it a UUID workspaceId, so recognize the reserved title too.
      const title = workspaceItemTitle(item)
      if (title === 'default-workspace' || (item !== null && item !== undefined && item.workspaceId === 'default-workspace')) return translate('relation.defaultWorkspace')
      return title
    }
    function workspaceTreeOf(workspaces, sortByTitle = false) {
      const items = Array.isArray(workspaces)
        ? workspaces.filter(item => item !== null && item !== undefined && typeof item.workspaceId === 'string' && item.workspaceId !== '')
        : []
      const map = new Map()
      const nodes = []
      for (const item of items) {
        if (map.has(item.workspaceId)) continue
        const node = { id: item.workspaceId, item, title: workspaceItemTitle(item), path: typeof item.path === 'string' ? normalizePath(item.path) : '', children: [], parent: null }
        map.set(node.id, node)
        nodes.push(node)
      }
      const roots = []
      for (const node of nodes) {
        let best = null
        let bestLength = -1
        if (node.path !== '') {
          const lower = node.path.toLowerCase()
          for (const candidate of nodes) {
            if (candidate === node || candidate.path === '') continue
            const base = candidate.path.toLowerCase()
            if (node.path.length <= candidate.path.length) continue
            if (!lower.startsWith(base + '/')) continue
            if (base.length > bestLength) {
              best = candidate
              bestLength = base.length
            }
          }
        }
        if (best !== null) {
          node.parent = best.id
          best.children.push(node)
        } else {
          roots.push(node)
        }
      }
      const byTitle = (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' })
      const order = []
      const walk = (node) => {
        if (sortByTitle) node.children.sort(byTitle)
        order.push(node.item)
        for (const child of node.children) walk(child)
      }
      if (sortByTitle) roots.sort(byTitle)
      for (const root of roots) walk(root)
      return { roots, order, map }
    }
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
    let parentCacheKey = null
    let parentCacheMap = new Map()
    function parentWorkspaceIdOf(workspaceId) {
      const items = workspaceItems()
      const key = items.map(item => String(item && item.workspaceId || '') + '\u0000' + String(item && item.path || '')).join('\u0001')
        + '\u0002' + JSON.stringify(relationParents || {})
      if (key !== parentCacheKey) {
        parentCacheKey = key
        const forest = relationForestOf(items, relationParents, false)
        const map = new Map()
        for (const [id, node] of forest.map) {
          if (node.parent !== null) map.set(id, node.parent)
        }
        parentCacheMap = map
      }
      return parentCacheMap.has(workspaceId) ? parentCacheMap.get(workspaceId) : null
    }
    function effectiveEntry(workspaceId, trail) {
      const stored = entryOf(workspaceId)
      const explicit = typeof stored.color === 'string' && stored.color !== '' ? stored.color : null
      const inheritBg = stored.inheritBg === true
      const inheritText = stored.inheritText === true
      const result = {
        icon: typeof stored.icon === 'string' && stored.icon !== '' ? stored.icon : null,
        color: explicit !== null ? explicit : autoColorFor(workspaceId),
        auto: explicit === null,
        textColor: typeof stored.textColor === 'string' && stored.textColor !== '' ? stored.textColor : null,
        inheritBg,
        inheritText,
        parentId: parentWorkspaceIdOf(workspaceId),
      }
      if ((inheritBg || inheritText) && result.parentId !== null) {
        const seen = trail instanceof Set ? trail : new Set()
        if (!seen.has(workspaceId)) {
          seen.add(workspaceId)
          if (!seen.has(result.parentId)) {
            const parent = effectiveEntry(result.parentId, seen)
            if (inheritBg) {
              result.color = parent.color
              result.auto = parent.auto
            }
            if (inheritText) result.textColor = parent.textColor
          }
        }
      }
      return result
    }
    /* Host services are looked up lazily: the plugin only needs them once the
     * sub-workspace dialog is actually opened. */
    let runtime = null
    function serviceOf(name) {
      try { return runtime !== null && runtime.ctx ? runtime.ctx.get(name) : null } catch (error) { return null }
    }
    function workspaceItems() {
      const service = serviceOf('workspaces')
      const store = service === null || service === undefined ? null : service.list
      const snapshot = store !== null && store !== undefined && typeof store.getSnapshot === 'function' ? store.getSnapshot() : null
      return snapshot !== null && snapshot !== undefined && Array.isArray(snapshot.items) ? snapshot.items : []
    }
    async function autoSortWorkspaces() {
      const service = serviceOf('workspaces')
      if (service === null || service === undefined || typeof service.insertBefore !== 'function') {
        throw new Error(translate('sub.noService'))
      }
      const items = workspaceItems()
      if (items.length < 2) return items.length
      const tree = relationForestOf(items, relationParents, true)
      const order = tree.order.map(item => item.workspaceId)
      const working = items.map(item => item.workspaceId)
      for (let index = 0; index < order.length; index += 1) {
        const target = order[index]
        if (working[index] === target) continue
        const from = working.indexOf(target)
        if (from < 0) continue
        const anchor = working[index]
        if (anchor === undefined || anchor === target) await service.insertBefore(target)
        else await service.insertBefore(target, anchor)
        working.splice(from, 1)
        if (anchor === undefined) working.push(target)
        else working.splice(index, 0, target)
      }
      // Sorting by title is an explicit "follow titles everywhere" action:
      // stale manual sibling order must not override it afterwards.
      if (Object.keys(relationOrders).length > 0) persistRelationOrders({})
      return order.length
    }
    function autoColorPatches(items) {
      const patches = {}
      for (const item of items) {
        if (item === null || item === undefined || typeof item.workspaceId !== 'string' || item.workspaceId === '') continue
        const color = autoColorFor(item.workspaceId)
        patches[item.workspaceId] = { color, textColor: readableTextColor(color), inheritBg: null, inheritText: null }
      }
      return patches
    }
    function errorText(error) {
      if (error === null || error === undefined) return translate('sub.failed')
      if (typeof error === 'string') return error
      if (typeof error.message === 'string' && error.message !== '') return error.message
      if (typeof error.code === 'string') return error.code
      try { return JSON.stringify(error) } catch (other) { return translate('sub.failed') }
    }
    function childNameKey(name) {
      if (name === '') return 'sub.nameRequired'
      if (name === '.' || name === '..') return 'sub.nameInvalid'
      if (/[\\/:*?"<>|]/.test(name)) return 'sub.nameChars'
      if (/[. ]$/.test(name)) return 'sub.nameTrailing'
      return null
    }
    function baseNameOf(path) {
      const parts = String(path).replace(/\\/g, '/').replace(/\/+$/, '').split('/')
      return parts.length === 0 ? '' : parts[parts.length - 1]
    }
    function normalizePath(value) {
      return String(value).replace(/\\/g, '/').replace(/\/+$/, '')
    }
    function childrenOfWorkspace(workspaces, parentId, parentPath) {
      const items = Array.isArray(workspaces) ? workspaces : []
      const parent = items.find(item => item !== null && item !== undefined && item.workspaceId === parentId) || null
      const rawPath = typeof parentPath === 'string' && parentPath !== '' ? parentPath : (parent !== null && typeof parent.path === 'string' ? parent.path : '')
      if (typeof rawPath !== 'string' || rawPath === '') return { parent, path: null, children: [], base: null }
      const base = normalizePath(rawPath)
      const baseLower = base.toLowerCase()
      const children = []
      for (const item of items) {
        if (item === null || item === undefined || item.workspaceId === parentId || typeof item.path !== 'string') continue
        const candidate = normalizePath(item.path)
        if (candidate.length <= base.length) continue
        if (candidate.toLowerCase().startsWith(baseLower + '/')) {
          const depth = Math.max(0, candidate.split('/').length - base.split('/').length - 1)
          children.push({ item, depth })
        }
      }
      children.sort((a, b) => String(a.item.path).localeCompare(String(b.item.path)))
      return { parent, path: rawPath, children, base }
    }
    /* Logical parent links live only in this browser profile. They never move a
     * folder and never change a DSH workspace record. Native path nesting still
     * works underneath. An explicit link overrides it; null is an explicit root
     * override so a natively nested workspace can also be lifted to the top. */
    const RELATION_ERROR_KEYS = {
      E_SELF: 'relation.err.self',
      E_DESCENDANT: 'relation.err.descendant',
      E_SAME_PARENT: 'relation.err.sameParent',
      E_SOURCE_MISSING: 'relation.err.sourceMissing',
      E_TARGET_MISSING: 'relation.err.targetMissing',
      E_NOT_CHILD: 'relation.err.notChild',
      E_STORAGE: 'relation.err.storage',
    }
    function relationFailure(code) {
      const error = new Error(code)
      error.code = code
      return error
    }
    function relationErrorText(error) {
      const code = error !== null && error !== undefined && typeof error.code === 'string' ? error.code : ''
      const key = Object.prototype.hasOwnProperty.call(RELATION_ERROR_KEYS, code) ? RELATION_ERROR_KEYS[code] : null
      if (key !== null) return translate(key)
      return translate('relation.err.unknown') + ' ' + errorText(error)
    }
    function uniqueWorkspaceItems(workspaces) {
      const items = []
      const seen = new Set()
      for (const item of Array.isArray(workspaces) ? workspaces : []) {
        if (item === null || item === undefined || typeof item.workspaceId !== 'string' || item.workspaceId === '') continue
        if (seen.has(item.workspaceId)) continue
        seen.add(item.workspaceId)
        items.push(item)
      }
      return items
    }
    function wouldCreateRelationCycle(parents, childId, parentId) {
      let cursor = parentId
      const seen = new Set([childId])
      while (typeof cursor === 'string' && cursor !== '') {
        if (seen.has(cursor)) return true
        seen.add(cursor)
        cursor = Object.prototype.hasOwnProperty.call(parents, cursor) ? parents[cursor] : null
      }
      return false
    }
    function relationForestOf(workspaces, rawParents, sortByTitle = false, orders = {}) {
      const items = uniqueWorkspaceItems(workspaces)
      const base = workspaceTreeOf(items, false)
      const effective = {}
      for (const [id, node] of base.map) {
        if (node.parent !== null) effective[id] = node.parent
      }
      const raw = rawParents !== null && typeof rawParents === 'object' && rawParents.parents !== undefined && rawParents.parents !== null && typeof rawParents.parents === 'object'
        ? rawParents.parents
        : (rawParents !== null && typeof rawParents === 'object' ? rawParents : {})
      const custom = {}
      for (const childId of Object.keys(raw)) {
        const parentId = raw[childId]
        if (!base.map.has(childId)) continue
        if (parentId === null) {
          delete effective[childId]
          custom[childId] = null
          continue
        }
        if (typeof parentId !== 'string' || !base.map.has(parentId)) continue
        if (parentId === childId || wouldCreateRelationCycle(effective, childId, parentId)) continue
        custom[childId] = parentId
        effective[childId] = parentId
      }
      const nodes = new Map()
      for (const item of items) {
        nodes.set(item.workspaceId, {
          id: item.workspaceId,
          item,
          title: relationWorkspaceTitle(item),
          path: typeof item.path === 'string' ? normalizePath(item.path) : '',
          children: [],
          parent: null,
        })
      }
      const roots = []
      for (const item of items) {
        const node = nodes.get(item.workspaceId)
        const parentId = Object.prototype.hasOwnProperty.call(effective, node.id) ? effective[node.id] : null
        const parent = parentId === null ? null : nodes.get(parentId) || null
        if (parent !== null && parent !== node) {
          node.parent = parent.id
          parent.children.push(node)
        } else {
          roots.push(node)
        }
      }
      const byTitle = (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' })
      /* Sibling order follows the persisted drag order first; workspaces the
       * order table does not mention keep their native list order. */
      const byStoredOrder = parentKey => {
        const list = orders !== null && typeof orders === 'object' && Array.isArray(orders[parentKey]) ? orders[parentKey] : []
        if (list.length === 0) return null
        const position = id => {
          const index = list.indexOf(id)
          return index < 0 ? Number.MAX_SAFE_INTEGER : index
        }
        return (a, b) => {
          const left = position(a.id !== undefined ? a.id : a.workspaceId)
          const right = position(b.id !== undefined ? b.id : b.workspaceId)
          return left - right
        }
      }
      const order = []
      const walk = (node) => {
        if (sortByTitle) node.children.sort(byTitle)
        else {
          const compare = byStoredOrder(node.id)
          if (compare !== null) node.children.sort(compare)
        }
        order.push(node.item)
        for (const child of node.children) walk(child)
      }
      if (sortByTitle) roots.sort(byTitle)
      else {
        const compare = byStoredOrder('')
        if (compare !== null) roots.sort(compare)
      }
      for (const root of roots) walk(root)
      return { roots, order, map: nodes, effectiveParents: effective, customParents: custom }
    }
    function relationDescendantIds(effectiveParents, workspaceId) {
      const result = new Set()
      let changed = true
      while (changed) {
        changed = false
        for (const childId of Object.keys(effectiveParents)) {
          if (result.has(childId)) continue
          const parentId = effectiveParents[childId]
          if (parentId === workspaceId || result.has(parentId)) {
            result.add(childId)
            changed = true
          }
        }
      }
      return result
    }
    function relationCandidateInfo(workspaces, rawParents, sourceId) {
      const items = uniqueWorkspaceItems(workspaces)
      const source = items.find(item => item.workspaceId === sourceId) || null
      if (source === null) return { source: null, candidates: [], currentParentId: null, descendantCount: 0, reason: 'invalidSource' }
      const forest = relationForestOf(items, rawParents, false)
      const currentParentId = Object.prototype.hasOwnProperty.call(forest.effectiveParents, sourceId) ? forest.effectiveParents[sourceId] : null
      const descendants = relationDescendantIds(forest.effectiveParents, sourceId)
      const candidates = items.filter(item => item.workspaceId !== sourceId
        && !descendants.has(item.workspaceId)
        && item.workspaceId !== currentParentId)
        .sort((a, b) => relationWorkspaceTitle(a).localeCompare(relationWorkspaceTitle(b), undefined, { numeric: true, sensitivity: 'base' }))
      return { source, candidates, currentParentId, descendantCount: descendants.size, reason: candidates.length > 0 ? '' : 'noTargets' }
    }
    function relationPlanFor(rawParents, workspaces, sourceId, targetId, detach) {
      const forest = relationForestOf(workspaces, rawParents, false)
      if (!forest.map.has(sourceId)) throw relationFailure('E_SOURCE_MISSING')
      if (detach) {
        const hasCustom = Object.prototype.hasOwnProperty.call(forest.customParents, sourceId)
        if (!Object.prototype.hasOwnProperty.call(forest.effectiveParents, sourceId)) throw relationFailure('E_NOT_CHILD')
        const nativeParent = workspaceTreeOf(uniqueWorkspaceItems(workspaces), false).map.get(sourceId).parent
        const next = { ...forest.customParents }
        // Removing a custom edge normally falls back to native path nesting.
        // A native child lifted to the top therefore needs an explicit null root.
        if (nativeParent !== null) next[sourceId] = null
        else delete next[sourceId]
        return next
      }
      if (!forest.map.has(targetId)) throw relationFailure('E_TARGET_MISSING')
      if (targetId === sourceId) throw relationFailure('E_SELF')
      if (relationDescendantIds(forest.effectiveParents, sourceId).has(targetId)) throw relationFailure('E_DESCENDANT')
      if (forest.effectiveParents[sourceId] === targetId) throw relationFailure('E_SAME_PARENT')
      return { ...forest.customParents, [sourceId]: targetId }
    }
    function relationTrailText(workspaces, rawParents, workspaceId) {
      const forest = relationForestOf(workspaces, rawParents, false)
      const titles = []
      const seen = new Set()
      let cursor = workspaceId
      while (typeof cursor === 'string' && cursor !== '' && forest.map.has(cursor) && !seen.has(cursor)) {
        seen.add(cursor)
        titles.unshift(forest.map.get(cursor).title)
        cursor = Object.prototype.hasOwnProperty.call(forest.effectiveParents, cursor) ? forest.effectiveParents[cursor] : null
      }
      return titles.join(' › ')
    }
    /* The same percentage reads stronger on white than on near-black, so the
     * tint is lighter in the light palette. */
    function isDarkTheme() {
      const bodyDark = document !== null && document.body !== null && document.body !== undefined && typeof document.body.hasAttribute === 'function' && document.body.hasAttribute('data-ds-dark-theme')
      const root = document === null || document === undefined ? null : document.documentElement
      const rootDark = root !== null && root !== undefined && typeof root.hasAttribute === 'function' && root.hasAttribute('data-ds-dark-theme')
      return Boolean(bodyDark || rootDark)
    }
    const CSS = [
      '.dws-root{position:fixed;inset:0;z-index:1200;pointer-events:none;}',
      '.dws-layer{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;}',
      '.dws-layerTop{background:var(--dsw-alias-bg-mask-1,rgba(0,0,0,.38));pointer-events:auto;}',
      '.dws-layer:not(.dws-layerTop){pointer-events:none;}',
      '.dws-layer:not(.dws-layerTop) .dws-card{transform:translate(-18px,-14px) scale(.95);opacity:.38;filter:saturate(.65);}',
      '.dws-stacked .dws-layerTop .dws-card{width:min(360px,calc(100vw - 56px));max-height:min(440px,calc(100vh - 130px));}',
      '.dws-card[data-dws-dialog="appearance"]{width:min(392px,calc(100vw - 32px));min-height:0;}',
      '.dws-dialogCard{position:relative;}',
      '.dws-livePreviewWrap{display:flex;flex-direction:column;gap:5px;min-width:0;}',
      '.dws-previewCaption{font-size:11px;opacity:.55;}',
      '.dws-livePreview{display:flex;align-items:center;gap:10px;min-width:0;padding:10px 12px;border-radius:10px;border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.24));box-sizing:border-box;transition:background .18s ease,border-color .18s ease,color .18s ease;}',
      '.dws-livePreviewTitle{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:600;}',
      '.dws-livePreviewCount{flex:0 0 auto;font-size:11px;font-weight:700;opacity:.75;font-variant-numeric:tabular-nums;}',
      '.dws-cardHero{display:flex;flex-direction:column;gap:9px;padding:12px;border-radius:12px;border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.24));box-sizing:border-box;transition:background .18s ease,border-color .18s ease,color .18s ease;}',
      '.dws-heroTop{display:flex;align-items:center;gap:10px;min-width:0;}',
      '.dws-heroIconBtn{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;padding:3px;margin:-3px;border:0;border-radius:10px;background:transparent;color:inherit;font:inherit;cursor:pointer;transition:background .15s ease,box-shadow .15s ease;}',
      '.dws-heroIconBtn:hover,.dws-heroIconBtn[aria-expanded="true"]{background:rgba(128,128,128,.22);box-shadow:0 0 0 1px rgba(128,128,128,.28);}',
      '.dws-heroText{flex:1 1 auto;min-width:0;}',
      '.dws-heroTitle{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:16px;line-height:1.35;}',
      '.dws-heroTitleBtn{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:1px 4px;margin:-1px -4px;border:0;border-radius:6px;background:transparent;color:inherit;font:inherit;font-weight:inherit;text-align:left;cursor:pointer;transition:background .15s ease;}',
      '.dws-heroTitleBtn:hover,.dws-heroTitleBtn[aria-expanded="true"]{background:rgba(128,128,128,.22);}',
      '.dws-heroMeta{display:flex;flex-wrap:wrap;align-items:center;gap:6px;}',
      '.dws-metaChip{display:inline-flex;align-items:center;gap:5px;max-width:100%;min-height:26px;padding:3px 8px;border:1px solid rgba(128,128,128,.26);border-radius:999px;background:rgba(128,128,128,.14);color:inherit;font:inherit;font-size:11px;line-height:1.2;cursor:pointer;box-sizing:border-box;white-space:nowrap;transition:background .15s ease,border-color .15s ease;}',
      '.dws-metaChip:hover,.dws-metaChip[aria-expanded="true"]{background:rgba(128,128,128,.26);border-color:rgba(128,128,128,.4);}',
      '.dws-metaGlyph{font-size:11px;font-weight:600;opacity:.8;}',
      '.dws-metaValue{font-variant-numeric:tabular-nums;font-weight:600;}',
      '.dws-metaSwatch{width:9px;height:9px;border-radius:50%;border:1px solid rgba(0,0,0,.18);box-sizing:border-box;flex:0 0 auto;}',
      '.dws-heroIconBtn:focus-visible,.dws-heroTitleBtn:focus-visible,.dws-metaChip:focus-visible{outline:2px solid rgba(128,128,128,.7);outline-offset:2px;}',
      '.dws-inlineBubble{position:relative;margin-top:-2px;padding:12px;border-radius:12px;box-sizing:border-box;background:var(--dsw-alias-bg-base,#161616);border:1px solid var(--dsw-alias-border-l3,rgba(128,128,128,.35));box-shadow:0 12px 30px rgba(0,0,0,.28);animation:dwsBubbleReveal .18s cubic-bezier(.2,.8,.2,1);transform-origin:top center;}',
      '.dws-inlineBubble::before{content:"";position:absolute;top:-5px;left:26px;width:9px;height:9px;transform:rotate(45deg);background:var(--dsw-alias-bg-base,#161616);border-left:1px solid var(--dsw-alias-border-l3,rgba(128,128,128,.35));border-top:1px solid var(--dsw-alias-border-l3,rgba(128,128,128,.35));}',
      '.dws-inlineSection{display:flex;flex-direction:column;gap:10px;min-width:0;}',
      '.dws-inlineStatus{margin:-2px 0 0;padding:0 2px;font-size:12px;}',
      '@keyframes dwsBubbleReveal{from{opacity:0;transform:translateY(-4px) scale(.985);}to{opacity:1;transform:none;}}',
      '.dws-appearanceFoot{justify-content:space-between;align-items:center;}',
      '.dws-resetLink{border-color:transparent;background:transparent;padding:0 4px;opacity:.68;}',
      '.dws-resetLink:hover{background:transparent;opacity:1;text-decoration:underline;}',
      '.dws-btnDanger{border-color:transparent;background:#E5484D;color:#fff;}',
      '.dws-btnDanger:hover{background:#E5484D;filter:brightness(1.08);}',
      '.dws-confirmModal{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;padding:18px;border-radius:inherit;background:rgba(0,0,0,.42);}',
      '.dws-confirmDialog{width:100%;max-width:300px;display:flex;flex-direction:column;gap:10px;padding:16px;border-radius:12px;box-sizing:border-box;background:var(--dsw-alias-bg-base,#161616);border:1px solid var(--dsw-alias-border-l3,rgba(128,128,128,.35));box-shadow:0 16px 40px rgba(0,0,0,.35);}',
      '.dws-confirmTitle{margin:0;font-size:14px;font-weight:600;}',
      '.dws-confirmDesc{margin:0;font-size:12px;line-height:1.5;opacity:.75;}',
      '.dws-confirmDialogActions{display:flex;justify-content:flex-end;gap:8px;margin-top:4px;}',
      '.dws-fieldError{margin:2px 0 0;font-size:11px;}',
      '.dws-customBlock{display:flex;flex-direction:column;gap:2px;min-width:0;}',
      '@media (prefers-reduced-motion:reduce){.dws-dialogCard *{animation:none!important;transition:none!important;}}',
      '.dws-card{width:min(430px,calc(100vw - 32px));max-height:calc(100vh - 80px);overflow:auto;',
      'box-sizing:border-box;padding:18px;border-radius:14px;display:flex;flex-direction:column;gap:14px;',
      'background:var(--dsw-alias-bg-base,#161616);color:var(--dsw-alias-label-primary,#f2f2f2);',
      'border:1px solid var(--dsw-alias-border-l3,rgba(128,128,128,.35));',
      'box-shadow:0 18px 48px rgba(0,0,0,.32);font:inherit;line-height:1.5;}',
      '.dws-head{display:flex;flex-direction:column;gap:2px;}',
      '.dws-title{margin:0;font-size:15px;font-weight:600;}',
      '.dws-sub{margin:0;font-size:12px;opacity:.6;word-break:break-all;}',
      '.dws-identity{display:flex;align-items:center;gap:10px;min-width:0;}',
      '.dws-identityBadge{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:10px;background:var(--dws-accent-soft,rgba(128,128,128,.12));}',
      '.dws-identityText{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:1px;}',
      '.dws-identityTitle{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:16px;}',
      '.dws-iconBtn{flex:0 0 auto;width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;padding:0;border:0;border-radius:7px;background:transparent;color:inherit;font:inherit;font-size:18px;line-height:1;cursor:pointer;opacity:.65;}',
      '.dws-iconBtn:hover{opacity:1;background:var(--dsw-alias-bg-l2,rgba(128,128,128,.12));}',
      '.dws-panel{display:flex;flex-direction:column;min-width:0;border-radius:10px;overflow:hidden;',
      'background:var(--dsw-alias-bg-l1,rgba(128,128,128,.07));box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l1,rgba(128,128,128,.16));}',
      '.dws-setting{display:flex;flex-direction:column;min-width:0;}',
      '.dws-setting + .dws-setting{border-top:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.14));}',
      '.dws-settingRow{display:flex;align-items:center;gap:10px;min-height:44px;padding:6px 10px;box-sizing:border-box;}',
      '.dws-settingLabel{flex:1 1 auto;min-width:0;font-size:12px;font-weight:600;letter-spacing:.02em;}',
      '.dws-disclosure{flex:0 1 auto;max-width:65%;display:inline-flex;align-items:center;justify-content:flex-end;gap:6px;min-width:0;height:30px;padding:0 6px;border:0;border-radius:7px;background:transparent;color:inherit;font:inherit;font-size:12px;cursor:pointer;box-sizing:border-box;}',
      '.dws-disclosure:hover{background:var(--dsw-alias-bg-l2,rgba(128,128,128,.12));}',
      '.dws-disclosure:focus-visible,.dws-moreToggle:focus-visible,.dws-childEntry:focus-visible,.dws-iconBtn:focus-visible{outline:2px solid var(--dws-accent-line,rgba(76,141,255,.55));outline-offset:1px;}',
      '.dws-disclosureCurrent{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-variant-numeric:tabular-nums;}',
      '.dws-disclosureChevron{flex:0 0 auto;font-size:9px;line-height:1;opacity:.55;transition:transform .15s ease;}',
      '[aria-expanded="true"] > .dws-disclosureChevron{transform:rotate(180deg);}',
      '.dws-swatch{flex:0 0 auto;width:16px;height:16px;border-radius:5px;border:1px solid rgba(0,0,0,.12);box-sizing:border-box;}',
      '.dws-disclosureBody{display:flex;flex-direction:column;gap:8px;padding:0 10px 10px;}',
      '.dws-moreToggle{flex:1 1 auto;display:flex;align-items:center;gap:8px;min-width:0;padding:6px 0;border:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;box-sizing:border-box;}',
      '.dws-moreTitle{flex:0 0 auto;font-size:12px;font-weight:600;letter-spacing:.02em;}',
      '.dws-moreSummary{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;opacity:.55;text-align:right;}',
      '.dws-disclosureBlock{display:flex;flex-direction:column;min-width:0;padding:0 10px;}',
      '.dws-disclosureBlock + .dws-disclosureBlock{border-top:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.14));}',
      '.dws-disclosureBlock > .dws-disclosureBody{padding:0 0 10px;}',
      '.dws-grow{flex:1 1 160px;min-width:0;margin:0;}',
      '.dws-card .dws-opacityRow{margin:0;padding:0 10px 10px;border-bottom:0;}',
      '.dws-childEntry{display:flex;align-items:center;gap:10px;width:100%;min-width:0;padding:10px 12px;border-radius:10px;box-sizing:border-box;',
      'border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.24));background:var(--dsw-alias-bg-l1,rgba(128,128,128,.07));color:inherit;font:inherit;text-align:left;cursor:pointer;}',
      '.dws-childEntry:hover{background:var(--dsw-alias-bg-l2,rgba(128,128,128,.12));}',
      '.dws-childEntryText{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:1px;}',
      '.dws-childEntryTitle{font-size:12px;font-weight:600;}',
      '.dws-childEntrySub{font-size:11px;opacity:.55;}',
      '.dws-entryPanel .dws-opacityRow{padding:10px 12px;margin:0;border-top:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.14));border-bottom:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.14));}',
      '.dws-entryPanel .dws-opacityRow .dws-opacityHint{opacity:.55;}',
      '.dws-more{border-top:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.14));}',
      '.dws-more > summary{list-style:none;display:flex;align-items:center;gap:10px;min-height:46px;padding:6px 12px;cursor:pointer;box-sizing:border-box;}',
      '.dws-more > summary::-webkit-details-marker{display:none;}',
      '.dws-more > summary:hover{background:var(--dsw-alias-bg-l2,rgba(128,128,128,.1));}',
      '.dws-more > summary:focus-visible{outline:2px solid var(--dws-accent-line,rgba(76,141,255,.55));outline-offset:-1px;}',
      '.dws-moreTitle{flex:1 1 auto;min-width:0;font-size:12px;font-weight:600;}',
      '.dws-moreChevron{flex:0 0 auto;font-size:15px;line-height:1;opacity:.45;transition:transform .15s ease;}',
      '.dws-more[open] > summary .dws-moreChevron{transform:rotate(90deg);}',
      '.dws-moreBody{display:flex;flex-direction:column;border-top:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.14));}',
      '.dws-emptyState{display:flex;flex-direction:column;align-items:flex-start;gap:8px;}',
      '.dws-entryRow{display:flex;align-items:center;gap:10px;width:100%;min-width:0;min-height:52px;padding:8px 12px;box-sizing:border-box;border:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;}',
      '.dws-entryRow + .dws-entryRow{border-top:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.14));}',
      '.dws-entryRow:hover{background:var(--dsw-alias-bg-l2,rgba(128,128,128,.12));}',
      '.dws-entryRow:focus-visible,.dws-backBtn:focus-visible{outline:2px solid var(--dws-accent-line,rgba(76,141,255,.55));outline-offset:-1px;}',
      '.dws-entryPreview{flex:0 0 auto;width:30px;height:30px;display:inline-flex;align-items:center;justify-content:center;border-radius:8px;background:var(--dsw-alias-bg-l2,rgba(128,128,128,.12));font-size:12px;line-height:1;}',
      '.dws-entryGlyph{font-size:12px;font-weight:600;letter-spacing:-.02em;}',
      '.dws-entryText{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:1px;}',
      '.dws-entryTitle{font-size:12px;font-weight:600;}',
      '.dws-entrySummary{font-size:11px;opacity:.55;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.dws-entryAction{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;min-width:14px;padding:0;border:0;background:transparent;font-size:17px;line-height:1;opacity:.45;white-space:nowrap;}',
      '.dws-entryRow:hover .dws-entryAction,.dws-entryRow:focus-visible .dws-entryAction{opacity:1;}',
      '.dws-backBtn{flex:0 0 auto;width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;padding:0;border:0;border-radius:7px;background:transparent;color:inherit;font:inherit;font-size:22px;line-height:1;cursor:pointer;opacity:.7;}',
      '.dws-backBtn:hover{opacity:1;background:var(--dsw-alias-bg-l2,rgba(128,128,128,.12));}',
      '.dws-subPanel{padding:12px;gap:10px;}',
      '.dws-subGroup{display:flex;flex-direction:column;gap:8px;min-width:0;}',
      '.dws-subGroup + .dws-subGroup{border-top:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.14));padding-top:10px;}',
      '.dws-label{font-size:12px;font-weight:600;letter-spacing:.02em;opacity:.75;}',
      '.dws-grid{display:grid;grid-template-columns:repeat(8,1fr);gap:6px;}',
      '.dws-cell{height:34px;display:flex;align-items:center;justify-content:center;padding:0;',
      'font-size:16px;line-height:1;cursor:pointer;border-radius:8px;',
      'background:var(--dsw-alias-bg-l2,rgba(128,128,128,.12));',
      'border:1px solid transparent;color:inherit;}',
      '.dws-cell:hover{background:var(--dsw-alias-bg-l3,rgba(128,128,128,.2));}',
      '.dws-cell[aria-pressed=true]{border-color:var(--dws-accent,#4C8DFF);',
      'background:var(--dws-accent-soft,rgba(76,141,255,.18));}',
      '.dws-cells{margin:0;padding:0;display:grid;grid-template-columns:repeat(10,1fr);gap:6px;}',
      '.dws-dot{width:100%;height:28px;border-radius:8px;border:1px solid transparent;cursor:pointer;padding:0;}',
      '.dws-dot[aria-pressed=true]{outline:2px solid currentColor;outline-offset:2px;}',
      '.dws-custom{display:flex;align-items:center;gap:6px;}',
      '.dws-colorPicker{width:32px;height:30px;padding:2px;border-radius:8px;cursor:pointer;box-sizing:border-box;',
      'border:1px solid var(--dsw-alias-border-l3,rgba(128,128,128,.35));background:transparent;}',
      '.dws-customInput{height:30px;flex:1 1 90px;min-width:0;border-radius:8px;padding:0 9px;font:inherit;font-size:12px;',
      'color:inherit;background:var(--dsw-alias-bg-l2,rgba(128,128,128,.12));',
      'border:1px solid var(--dsw-alias-border-l3,rgba(128,128,128,.35));box-sizing:border-box;}',
      '.dws-customInput[aria-invalid=true]{border-color:#F03E3E;}',
      '.dws-tools{display:flex;flex-wrap:wrap;gap:8px;}',
      '.dws-tools .dws-btn{flex:1 1 auto;}',
      '.dws-preview{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;',
      'background:var(--dsw-alias-bg-l1,rgba(128,128,128,.08));}',
      '.dws-previewBadge{width:22px;height:22px;border-radius:6px;display:flex;align-items:center;',
      'justify-content:center;font-size:13px;line-height:1;}',
      '.dws-previewText{font-size:13px;font-weight:600;}',
      '.dws-hint{margin:0;font-size:11px;opacity:.55;}',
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
      '[data-dws-active="1"]::before{width:4px;box-shadow:0 0 8px var(--dws-accent,transparent);}',
      '[data-dws-row][data-dws-active="1"]{border-radius:8px;',
      'background-color:var(--dws-group-active-bg,var(--dws-accent-soft,rgba(76,141,255,.2)))!important;',
      'box-shadow:inset 0 0 0 1px var(--dws-group-line,var(--dws-accent,transparent));}',
      '[data-dws-glyph]{display:inline-flex;align-items:center;justify-content:center;',
      'min-width:20px;border-radius:6px;}',
      '[data-dws-glyph] > svg{display:none!important;}',
      '[data-dws-glyph]::before{content:attr(data-dws-glyph);font-size:13px;line-height:1;}',
      '[data-dws-glyph][data-dws-ring="1"]{box-shadow:0 0 0 2px var(--dws-accent);',
      'background:var(--dws-accent-soft,rgba(76,141,255,.16));}',
      '[data-dws-glyph]::before{color:var(--dws-accent,inherit);}',
      '[data-dws-row]:hover [data-dws-glyph]{display:inline-flex!important;}',
      '[data-dws-row][aria-expanded="false"] [data-dws-glyph]::before{opacity:.55;}',
      '[data-dws-glyph][data-dws-ws-toggle]{cursor:pointer;}',
      '[data-dws-row][data-dws-active="1"] [data-dws-text] [class*="_title"]{font-weight:700;}',
      '[data-dws-ws-toggle]{position:relative;-webkit-app-region:no-drag;}',
      '[data-dws-ws-toggle]::after{content:attr(data-dws-toggle-glyph);position:absolute;right:-4px;bottom:-4px;',
      'width:11px;height:11px;display:flex;align-items:center;justify-content:center;border-radius:50%;',
      'background:var(--dws-accent-soft,rgba(128,128,128,.22));color:var(--dws-accent,currentColor);',
      'font-size:8px;line-height:1;z-index:2;opacity:.82;pointer-events:none;transition:opacity .15s ease,transform .15s ease;}',
      '[data-dws-ws-toggle]:hover::after,[data-dws-ws-toggle]:focus-visible::after{opacity:0;transform:none;}',
      '[data-dws-ws-toggle]:hover::before,[data-dws-ws-toggle]:focus-visible::before{opacity:0!important;}',
      '[data-dws-ws-toggle]:hover{background:var(--dws-accent-soft,rgba(128,128,128,.14));border-radius:6px;}',
      '[data-dws-ws-toggle]:hover .dws-wsCount,[data-dws-ws-toggle]:focus-visible .dws-wsCount{display:flex;}',
      '.dws-wsCount{position:absolute;inset:0;display:none;align-items:center;justify-content:center;border-radius:6px;',
      'background:var(--dws-count-bg,#4C8DFF);color:var(--dws-count-fg,#fff);',
      'font-size:11px;font-weight:800;line-height:1;font-variant-numeric:tabular-nums;letter-spacing:-.02em;',
      'pointer-events:none;z-index:1;}',
      '.dws-confirmBar{display:flex;flex-direction:column;gap:8px;padding:9px 10px;border-radius:8px;',
      'background:var(--dsw-alias-bg-l2,rgba(128,128,128,.12));border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.24));}',
      '.dws-confirmText{margin:0;font-size:11px;line-height:1.45;opacity:.85;}',
      '.dws-confirmActions{display:flex;justify-content:flex-end;gap:6px;}',
      /* title text colour: only the project row title itself ---------------- */
      '[data-dws-text] [class*="_title"]{color:var(--dws-title,inherit);}',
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
      '.dws-switcherHead{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 8px 6px;font-size:11px;opacity:.62;}',
      '.dws-switcherSort{width:22px;height:22px;display:inline-flex;align-items:center;justify-content:center;',
      'padding:0;border:0;border-radius:6px;background:transparent;color:inherit;cursor:pointer;font:inherit;font-size:13px;',
      'line-height:1;opacity:1;-webkit-app-region:no-drag;}',
      '.dws-switcherSort:hover{background:var(--dws-hover,rgba(128,128,128,.15));}',
      '.dws-switcherSort:focus-visible{outline:2px solid var(--dws-accent-line,rgba(76,141,255,.5));outline-offset:1px;}',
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
      '.dws-switcherRow{display:flex;align-items:stretch;gap:4px;padding-left:calc(var(--dws-depth,0) * 14px);}',
      '.dws-switcherRow > .dws-switcherItem{flex:1 1 auto;width:auto;}',
      '.dws-switcherToggle{flex:0 0 auto;width:22px;height:30px;display:flex;align-items:center;justify-content:center;',
      'padding:0;border:0;border-radius:6px;background:transparent;color:inherit;opacity:.65;cursor:pointer;',
      'font:inherit;font-size:11px;line-height:1;user-select:none;-webkit-app-region:no-drag;}',
      '.dws-switcherToggle:hover{background:var(--dws-hover,rgba(128,128,128,.15));opacity:1;}',
      '.dws-switcherToggle:focus-visible{outline:2px solid var(--dws-accent-line,rgba(76,141,255,.5));outline-offset:1px;}',
      '.dws-switcherToggleEmpty{visibility:hidden;pointer-events:none;}',
      '.dws-switcherChildren{display:flex;flex-direction:column;gap:2px;}',
      '.dws-switcherChildren[hidden]{display:none;}',
      '.dws-switcherNode{display:flex;flex-direction:column;gap:2px;}',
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
      '[data-dws-group-active="1"]{box-shadow:inset 0 0 0 2px var(--dws-group-line,transparent);}',
      /* The selected session keeps the project colour instead of the neutral hover grey. */
      '[data-dws-group] [data-row-key^="session:"][class*="selected"]{background-color:var(--dws-group-select,transparent)!important;}',
      /* followed conversations: the only pending area, pinned above the list ---- */
      '.dws-followPanel{position:sticky;top:0;z-index:6;display:flex;flex-direction:column;gap:2px;min-width:0;',
      'margin:0 0 6px;padding:6px 4px 7px;border-radius:10px;border:2px solid #ffffff;',
      'background-color:var(--dws-follow-bg,#f7f8fa);',
      'background-image:linear-gradient(var(--dsw-alias-bg-l1,rgba(128,128,128,.06)),var(--dsw-alias-bg-l1,rgba(128,128,128,.06)));',
      'box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l1,rgba(128,128,128,.18)),0 0 0 2px rgba(0,0,0,.42),0 2px 10px rgba(0,0,0,.28);',
      'box-sizing:border-box;isolation:isolate;}',
      '.dws-followHeadRow{display:flex;align-items:center;gap:2px;min-width:0;}',
      '.dws-followHead{display:flex;align-items:center;gap:6px;flex:1 1 auto;min-width:0;height:30px;padding:0 6px;',
      'border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-primary,inherit);',
      'font:inherit;font-size:13px;line-height:1.4;font-weight:700;text-align:left;cursor:pointer;box-sizing:border-box;}',
      '.dws-followHead:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.1));}',
      '.dws-followHead:focus-visible{outline:2px solid var(--dsw-alias-link,#4C8DFF);outline-offset:1px;}',
      '.dws-followColorsBtn{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;padding:0;',
      'border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary,inherit);font:inherit;font-size:13px;line-height:1;',
      'cursor:pointer;box-sizing:border-box;}',
      '.dws-followColorsBtn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.1));}',
      '.dws-followColorsBtn[aria-expanded="true"]{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.12));',
      'box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l2,rgba(128,128,128,.24));}',
      '.dws-followColorsBtn:focus-visible{outline:2px solid var(--dsw-alias-link,#4C8DFF);outline-offset:1px;}',
      '.dws-followStar{flex:0 0 auto;font-size:12px;line-height:1;color:#E8A317;}',
      '.dws-followHeadTitle{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.dws-followTotal{flex:0 0 auto;font-size:11px;line-height:1.5;padding:0 6px;border-radius:999px;',
      'background:var(--dsw-alias-bg-l2,rgba(128,128,128,.14));font-weight:600;}',
      '.dws-followChevron{flex:0 0 auto;font-size:10px;line-height:1;opacity:.55;transition:transform .15s ease;}',
      '.dws-followPanel[data-dws-follow-collapsed="1"] .dws-followChevron{transform:rotate(-90deg);}',
      '.dws-followPalette{display:flex;flex-direction:column;gap:5px;min-width:0;margin:4px 4px 2px;padding:7px 8px;border-radius:8px;',
      'background:var(--dsw-alias-bg-l2,rgba(128,128,128,.1));box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l1,rgba(128,128,128,.16));}',
      '.dws-followPanel[data-dws-follow-collapsed="1"] .dws-followPalette{display:none;}',
      '.dws-followColorRow{display:flex;flex-direction:column;gap:4px;min-width:0;}',
      '.dws-followColorTop{display:flex;align-items:center;gap:6px;min-width:0;}',
      '.dws-followColorSwatches{display:flex;align-items:center;gap:4px;flex-wrap:wrap;min-width:0;}',
      '.dws-followColorLabel{flex:1 1 auto;min-width:0;font-size:12px;font-weight:600;line-height:1.4;overflow:hidden;text-overflow:ellipsis;',
      'white-space:nowrap;color:var(--dws-follow-accent,inherit);}',
      '.dws-followSwatch{flex:0 0 auto;width:14px;height:14px;padding:0;border:0;border-radius:50%;cursor:pointer;box-sizing:border-box;',
      'background:var(--dws-swatch,#888);box-shadow:inset 0 0 0 1px rgba(0,0,0,.16);}',
      '.dws-followSwatch[aria-pressed="true"]{box-shadow:0 0 0 2px var(--dws-swatch,#888),0 0 0 3px var(--dws-follow-bg,#fff);}',
      '.dws-followSwatch:focus-visible{outline:2px solid var(--dsw-alias-link,#4C8DFF);outline-offset:2px;}',
      '.dws-followColorInput{flex:0 0 auto;width:22px;height:18px;padding:0;border:0;border-radius:4px;background:transparent;cursor:pointer;box-sizing:border-box;}',
      '.dws-followColorReset{flex:0 0 auto;margin-left:auto;height:20px;padding:0 6px;border:0;border-radius:5px;background:transparent;',
      'color:var(--dsw-alias-label-secondary,inherit);font:inherit;font-size:11px;line-height:1;cursor:pointer;box-sizing:border-box;}',
      '.dws-followColorReset:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.1));}',
      '.dws-followColorReset:disabled{opacity:.4;cursor:default;}',
      '.dws-opacityRow{display:flex;flex-direction:column;gap:4px;min-width:0;padding-bottom:7px;margin-bottom:2px;',
      'border-bottom:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.18));}',
      '.dws-opacityTop{display:flex;align-items:center;gap:6px;min-width:0;}',
      '.dws-opacityLabel{flex:1 1 auto;min-width:0;font-size:12px;font-weight:600;line-height:1.4;overflow:hidden;text-overflow:ellipsis;',
      'white-space:nowrap;color:var(--dsw-alias-label-primary,inherit);}',
      '.dws-opacityValue{flex:0 0 auto;min-width:34px;text-align:right;font-size:11px;font-variant-numeric:tabular-nums;',
      'color:var(--dsw-alias-label-secondary,inherit);}',
      '.dws-opacityRange{width:100%;height:18px;margin:0;padding:0;cursor:pointer;accent-color:var(--dsw-alias-link,#4C8DFF);',
      'background:linear-gradient(to right,var(--dsw-alias-link,#4C8DFF) 0,var(--dsw-alias-link,#4C8DFF) var(--dws-opacity-fill,100%),',
      'var(--dsw-alias-border-l2,rgba(128,128,128,.3)) var(--dws-opacity-fill,100%),',
      'var(--dsw-alias-border-l2,rgba(128,128,128,.3)) 100%);border-radius:999px;box-sizing:border-box;}',
      '.dws-opacityRange:focus-visible{outline:2px solid var(--dsw-alias-link,#4C8DFF);outline-offset:2px;}',
      '.dws-opacityHint{font-size:10px;line-height:1.45;color:var(--dsw-alias-label-secondary,inherit);opacity:.8;}',
      '.dws-followBody{display:flex;flex-direction:column;gap:7px;min-width:0;}',
      '.dws-followPanel[data-dws-follow-collapsed="1"] .dws-followBody{display:none;}',
      '.dws-followEmpty{font-size:12px;line-height:1.45;padding:2px 8px 4px;opacity:.6;}',
      '.dws-followGroup{position:relative;display:flex;flex-direction:column;gap:2px;min-width:0;border-radius:9px;padding:1px 3px 4px;',
      'box-sizing:border-box;background:color-mix(in srgb,var(--dws-follow-accent,#8B93A1) 8%,transparent);',
      'box-shadow:inset 3px 0 0 var(--dws-follow-accent,#8B93A1),inset 0 0 0 1px color-mix(in srgb,var(--dws-follow-accent,#8B93A1) 32%,transparent);}',
      '.dws-followGroup[data-dws-follow-group="waiting"]{--dws-follow-accent:#E8A317;}',
      '.dws-followGroup[data-dws-follow-group="running"]{--dws-follow-accent:#4C8DFF;}',
      '.dws-followGroup[data-dws-follow-group="unread"]{--dws-follow-accent:#12B886;}',
      '.dws-followGroup[data-dws-follow-group="current"]{--dws-follow-accent:#9AA3B2;background:var(--dsw-alias-bg-l1,rgba(128,128,128,.05));',
      'box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l1,rgba(128,128,128,.18));}',
      '.dws-followDivider{flex:0 0 auto;height:1px;margin:1px 8px 0;background:var(--dsw-alias-border-l1,rgba(128,128,128,.18));}',
      '.dws-followGroupHead{display:flex;align-items:center;gap:6px;padding:4px 8px 1px;font-size:13px;line-height:1.45;',
      'font-weight:700;color:var(--dws-follow-accent,#8B93A1);animation:dws-follow-blink 2s ease-in-out infinite;}',
      '.dws-followGroup[data-dws-follow-group="running"] .dws-followGroupHead{animation-delay:-.65s;}',
      '.dws-followGroup[data-dws-follow-group="unread"] .dws-followGroupHead{animation-delay:-1.3s;}',
      '.dws-followGroup[data-dws-follow-group="current"] .dws-followGroupHead{animation:none;}',
      '@keyframes dws-follow-blink{0%,100%{opacity:1;filter:brightness(1);}50%{opacity:.38;filter:brightness(1.45);}}',
      '@keyframes dws-follow-pulse{0%,100%{opacity:1;transform:scale(1);}50%{opacity:.35;transform:scale(.76);}}',
      '.dws-followGroupIcon{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:15px;font-size:12px;line-height:1;',
      'color:var(--dws-follow-accent,#8B93A1);}',
      '.dws-followGroup[data-dws-follow-group="running"] .dws-followGroupIcon{animation:dws-follow-pulse 1.1s ease-in-out infinite;}',
      '.dws-followGroupTitle{flex:0 0 auto;}',
      '.dws-followGroupCount{flex:0 0 auto;font-size:11px;font-weight:600;opacity:.8;}',
      '.dws-followItem{position:relative;display:flex;align-items:center;gap:6px;width:100%;min-width:0;min-height:30px;padding:2px 8px 2px 12px;',
      'border:0;border-radius:8px;background:var(--dws-item-bg,rgba(20,22,27,.72));color:#ffffff;font:inherit;font-size:13px;line-height:1.3;',
      'text-align:left;cursor:pointer;box-sizing:border-box;overflow:hidden;transition:background .18s ease,box-shadow .18s ease;}',
      '.dws-followItem > *:not(.dws-followFireworks){position:relative;z-index:1;}',
      '.dws-followFireworks{position:absolute;inset:0;z-index:0;display:block;width:100%;height:100%;pointer-events:none;}',
      '.dws-followItem:hover{background:var(--dws-item-bg-strong,var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.1)));}',
      '.dws-followItem:focus-visible{outline:2px solid var(--dws-follow-accent,#8B93A1);outline-offset:1px;}',
      '.dws-followItem.dws-followActive{background:var(--dws-item-bg-strong,var(--dsw-alias-interactive-bg-hover,rgba(128,128,128,.12)));',
      'box-shadow:inset 0 0 0 1px var(--dws-item-line,var(--dsw-alias-border-l2,rgba(128,128,128,.24)));}',
      '.dws-followItemDot{width:6px;height:6px;border-radius:50%;flex:0 0 auto;background:var(--dws-follow-accent,#8B93A1);}',
      '.dws-followProject{flex:0 1 auto;max-width:40%;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;',
      'font-size:12px;font-weight:700;color:#ffffff;}',
      '.dws-followItemTitle{flex:1 1 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;',
      'font-size:13px;font-weight:500;color:#ffffff;}',
      '.dws-followItem.dws-followActive .dws-followItemTitle,.dws-followItem.dws-followActive .dws-followProject{font-weight:700;}',
      '.dws-followTag{flex:0 0 auto;font-size:11px;line-height:1.5;padding:0 5px;border-radius:999px;',
      'color:var(--dws-follow-accent,#8B93A1);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--dws-follow-accent,#8B93A1) 45%,transparent);',
      'white-space:nowrap;}',
      '.dws-inheritBlock{display:flex;flex-direction:column;gap:8px;}',
      '.dws-inherit{display:flex;flex-wrap:wrap;gap:8px;}',
      '.dws-toggle{height:28px;padding:0 10px;border-radius:8px;cursor:pointer;font:inherit;font-size:11px;',
      'color:inherit;background:transparent;border:1px solid var(--dsw-alias-border-l3,rgba(128,128,128,.35));}',
      '.dws-toggle:hover{background:var(--dsw-alias-bg-l2,rgba(128,128,128,.14));}',
      '.dws-toggle[aria-pressed="true"]{background:var(--dws-accent-soft,rgba(76,141,255,.16));',
      'border-color:var(--dws-accent,#4C8DFF);}',
      /* sub-workspace management ---------------------------------------------- */
      '.dws-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}',
      '.dws-rowMain{flex:1 1 140px;min-width:0;display:flex;flex-direction:column;gap:1px;}',
      '.dws-rowTitle{font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.dws-rowPath{font-size:11px;opacity:.55;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.dws-small{height:26px;padding:0 10px;font-size:11px;}',
      '.dws-danger{color:#F03E3E;border-color:rgba(240,62,62,.45);}',
      '.dws-error{font-size:11px;color:#F03E3E;word-break:break-word;}',
      '.dws-ok{font-size:11px;opacity:.65;word-break:break-word;}',
      '.dws-input{height:32px;border-radius:8px;padding:0 10px;font:inherit;font-size:12px;color:inherit;',
      'background:var(--dsw-alias-bg-l2,rgba(128,128,128,.12));',
      'border:1px solid var(--dsw-alias-border-l3,rgba(128,128,128,.35));min-width:0;flex:1 1 120px;box-sizing:border-box;}',
      '.dws-list{display:flex;flex-direction:column;gap:6px;}',
      '.dws-empty{font-size:12px;opacity:.6;line-height:1.5;}',
      '.dws-sectionTitle{display:flex;align-items:center;justify-content:space-between;gap:8px;}',
      '.dws-subActions{display:flex;align-items:center;gap:6px;}',
      '.dws-treeRow{display:flex;flex-direction:column;gap:4px;padding:6px 8px;border-radius:8px;background:var(--dsw-alias-bg-l1,rgba(128,128,128,.06));}',
      /* move an existing workspace -------------------------------------------- */
      '.dws-moveChoices{display:flex;flex-direction:column;gap:4px;max-height:220px;overflow-y:auto;',
      'padding:2px;margin:-2px;scrollbar-width:thin;}',
      '.dws-choice{display:flex;align-items:center;gap:8px;width:100%;min-width:0;padding:6px 8px;border-radius:8px;',
      'border:1px solid transparent;background:transparent;color:inherit;font:inherit;font-size:12px;text-align:left;cursor:pointer;box-sizing:border-box;}',
      '.dws-choice:hover{background:var(--dsw-alias-bg-l2,rgba(128,128,128,.12));}',
      '.dws-choice[aria-checked="true"]{background:var(--dws-accent-soft,rgba(76,141,255,.14));',
      'border-color:var(--dws-accent,rgba(76,141,255,.55));}',
      '.dws-choice:focus-visible{outline:2px solid var(--dws-accent-line,rgba(76,141,255,.5));outline-offset:1px;}',
      '.dws-choice:disabled{opacity:.55;cursor:default;}',
      '.dws-choiceText{display:flex;flex-direction:column;gap:1px;min-width:0;flex:1 1 auto;}',
      '.dws-choiceTitle{font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.dws-choicePath{font-size:10px;opacity:.55;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.dws-choiceRadio{flex:0 0 auto;font-size:12px;line-height:1;color:var(--dws-accent,currentColor);}',
      '.dws-previewBox{display:flex;flex-direction:column;gap:8px;padding:10px 11px;border-radius:10px;',
      'background:var(--dsw-alias-bg-l2,rgba(128,128,128,.1));',
      'box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l1,rgba(128,128,128,.18));}',
      '.dws-pathRow{display:flex;flex-direction:column;gap:1px;min-width:0;}',
      '.dws-pathLabel{font-size:10px;letter-spacing:.02em;opacity:.55;}',
      '.dws-pathValue{font:inherit;font-size:11px;line-height:1.45;word-break:break-all;}',
      '.dws-moveSuccess{display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:10px;',
      'background:var(--dws-accent-soft,rgba(76,141,255,.12));border:1px solid var(--dws-accent-line,rgba(76,141,255,.35));}',
      '.dws-moveSuccessHead{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;}',
      '.dws-nestedCount{font-size:11px;opacity:.7;margin:0;}',
      /* logical workspace hierarchy: the relation table drives order and indent ---- */
      '[data-dws-rel-list="1"]{display:flex!important;flex-direction:column;align-items:stretch;min-width:0;}',
      '[data-dws-rel-flatten="1"]{display:contents!important;}',
      '[data-dws-rel-list="1"] [data-dws-relation-child="1"]{padding-left:calc(var(--dws-rel-depth,0) * 14px);box-sizing:border-box;}',
      /* collapsing a workspace in the sidebar also hides its logical sub-workspaces */
      '[data-dws-rel-list="1"] [data-dws-relation-hidden="1"]:not([data-dws-relation-anim]){display:none!important;}',
      '[data-dws-rel-list="1"] [data-dws-relation-anim]{box-sizing:border-box!important;overflow:hidden!important;',
      'min-height:0!important;pointer-events:none!important;will-change:height,opacity;}',
      /* one parent workspace and all its sub-workspaces form a single card ---- */
      '[data-dws-rel-list="1"] [data-dws-rel-family="1"]{margin-top:0!important;margin-bottom:0!important;border-radius:0;',
      'background-color:var(--dws-family-bg,transparent)!important;transition:background .22s ease;',
      'box-shadow:inset 4px 0 0 0 var(--dws-family-line,transparent),inset -1.5px 0 0 0 var(--dws-family-border,transparent);}',
      '[data-dws-rel-list="1"] [data-dws-rel-family-start="1"]{border-top-left-radius:12px;border-top-right-radius:12px;',
      'box-shadow:inset 4px 0 0 0 var(--dws-family-line,transparent),inset -1.5px 0 0 0 var(--dws-family-border,transparent),',
      'inset 0 1.5px 0 0 var(--dws-family-border,transparent);}',
      '[data-dws-rel-list="1"] [data-dws-rel-family-end="1"]{border-bottom-left-radius:12px;border-bottom-right-radius:12px;',
      'box-shadow:inset 4px 0 0 0 var(--dws-family-line,transparent),inset -1.5px 0 0 0 var(--dws-family-border,transparent),',
      'inset 0 -1.5px 0 0 var(--dws-family-border,transparent);}',
      '[data-dws-rel-list="1"] [data-dws-rel-family-start="1"][data-dws-rel-family-end="1"]{',
      'box-shadow:inset 4px 0 0 0 var(--dws-family-line,transparent),inset -1.5px 0 0 0 var(--dws-family-border,transparent),',
      'inset 0 1.5px 0 0 var(--dws-family-border,transparent),inset 0 -1.5px 0 0 var(--dws-family-border,transparent);}',
      '[data-dws-rel-list="1"] [data-dws-rel-family="1"]:hover{background-color:var(--dws-family-bg,transparent)!important;}',
      '[data-dws-rel-list="1"] [data-dws-rel-family-root="1"]{padding-top:2px;padding-bottom:2px;box-sizing:border-box;}',
      '[data-dws-rel-list="1"] [data-dws-rel-family-end="1"]{margin-bottom:6px!important;}',
      '[data-dws-rel-list="1"] [data-dws-rel-family-start="1"]{margin-top:4px!important;}',
      /* drag targets: middle = become a child, top/bottom edge = sibling before/after */
      '[data-dws-rel-list="1"] [data-dws-drop="into"]{outline:2px solid var(--dws-family-line,currentColor);outline-offset:-2px;border-radius:10px;}',
      '[data-dws-rel-list="1"] [data-dws-drop="before"]{box-shadow:inset 0 3px 0 0 currentColor;}',
      '[data-dws-rel-list="1"] [data-dws-drop="after"]{box-shadow:inset 0 -3px 0 0 currentColor;}',
      '.dws-card:focus{outline:none;}',
      '@media (max-width:380px){',
      '.dws-cells{grid-template-columns:repeat(8,1fr);}',
      '}',
      '@media (max-height:680px){',
      '.dws-card{gap:10px;padding:14px;}',
      '.dws-grid{grid-template-columns:repeat(6,1fr);}',
      '.dws-cells{grid-template-columns:repeat(8,1fr);gap:6px;}',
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
    function readRelationParents() {
      try {
        const parsed = JSON.parse(window.localStorage.getItem(RELATION_KEY) || '{}')
        const raw = parsed !== null && typeof parsed === 'object' && parsed.parents !== null && typeof parsed.parents === 'object' ? parsed.parents : {}
        const parents = {}
        for (const childId of Object.keys(raw)) {
          const parentId = raw[childId]
          if (parentId === null || (typeof parentId === 'string' && parentId !== '' && parentId !== childId)) parents[childId] = parentId
        }
        return parents
      } catch (error) {
        return {}
      }
    }
    function readRelationOrders() {
      try {
        const parsed = JSON.parse(window.localStorage.getItem(RELATION_ORDER_KEY) || '{}')
        const raw = parsed !== null && typeof parsed === 'object' && parsed.orders !== null && typeof parsed.orders === 'object' ? parsed.orders : {}
        const orders = {}
        for (const key of Object.keys(raw)) {
          if (!Array.isArray(raw[key])) continue
          const list = []
          for (const id of raw[key]) {
            if (typeof id === 'string' && id !== '' && !list.includes(id)) list.push(id)
          }
          if (list.length > 0) orders[key] = list
        }
        return orders
      } catch (error) {
        return {}
      }
    }
    function readRelationCollapsed() {
      try {
        const parsed = JSON.parse(window.localStorage.getItem(RELATION_COLLAPSE_KEY) || '{}')
        const raw = parsed !== null && typeof parsed === 'object' && Array.isArray(parsed.collapsed) ? parsed.collapsed : []
        const collapsed = new Set()
        for (const id of raw) {
          if (typeof id === 'string' && id !== '') collapsed.add(id)
        }
        return collapsed
      } catch (error) {
        return new Set()
      }
    }
    let relationParents = readRelationParents()
    let relationOrders = readRelationOrders()
    let relationCollapsed = readRelationCollapsed()
    let dialog = null
    let dialogCancelPending = null
    function persistRelationParents(next) {
      try {
        window.localStorage.setItem(RELATION_KEY, JSON.stringify({ version: 1, parents: next }))
      } catch (error) {
        const failure = relationFailure('E_STORAGE')
        failure.cause = error
        throw failure
      }
      relationParents = next
      notify()
      scheduleSync()
    }
    function moveWorkspaceRelation(sourceId, targetId, detach = false) {
      const next = relationPlanFor(relationParents, workspaceItems(), sourceId, targetId, detach)
      persistRelationParents(next)
      return next
    }
    function persistRelationOrders(next) {
      try {
        window.localStorage.setItem(RELATION_ORDER_KEY, JSON.stringify({ version: 1, orders: next }))
      } catch (error) {
        const failure = relationFailure('E_STORAGE')
        failure.cause = error
        throw failure
      }
      relationOrders = next
      notify()
      scheduleSync()
    }
    function toggleRelationCollapsed(id, forceCollapsed) {
      if (typeof id !== 'string' || id === '') return
      const next = new Set(relationCollapsed)
      const shouldCollapse = typeof forceCollapsed === 'boolean' ? forceCollapsed : !next.has(id)
      if (shouldCollapse) next.add(id)
      else next.delete(id)
      try {
        window.localStorage.setItem(RELATION_COLLAPSE_KEY, JSON.stringify({ version: 1, collapsed: Array.from(next) }))
      } catch (error) {
        warn(error, 'relation collapse')
        return
      }
      relationCollapsed = next
      notify()
      scheduleSync()
    }
    function relationSiblingList(forest, parentKey, orders) {
      const parent = parentKey === '' ? null : forest.map.get(parentKey) || null
      const base = parent === null ? forest.roots : parent.children
      const allowed = new Set(base.map(node => node.id))
      const list = []
      const stored = orders !== null && typeof orders === 'object' && Array.isArray(orders[parentKey]) ? orders[parentKey] : []
      for (const id of stored) {
        if (allowed.has(id) && !list.includes(id)) list.push(id)
      }
      for (const node of base) {
        if (!list.includes(node.id)) list.push(node.id)
      }
      return list
    }
    /* Drag a workspace onto another one:
     *   into   -> it becomes a logical child of the target (appended last)
     *   before -> sibling directly above the target, under the target's parent
     *   after  -> sibling directly below the target, under the target's parent
     * Only logical links and sibling order change: no folder is moved and the
     * DSH workspace records stay untouched. */
    function relationDragPlan(workspaces, rawParents, orders, sourceId, targetId, zone) {
      if (zone !== 'into' && zone !== 'before' && zone !== 'after') return { ok: false, code: 'E_ZONE' }
      const items = uniqueWorkspaceItems(workspaces)
      const forest = relationForestOf(items, rawParents, false)
      if (!forest.map.has(sourceId)) return { ok: false, code: 'E_SOURCE_MISSING' }
      if (!forest.map.has(targetId)) return { ok: false, code: 'E_TARGET_MISSING' }
      if (sourceId === targetId) return { ok: false, code: 'E_SELF' }
      const descendants = relationDescendantIds(forest.effectiveParents, sourceId)
      if (descendants.has(targetId)) return { ok: false, code: 'E_DESCENDANT' }
      const currentOrders = orders !== null && typeof orders === 'object' ? orders : {}
      const nextOrders = {}
      for (const key of Object.keys(currentOrders)) {
        if (!Array.isArray(currentOrders[key])) continue
        const list = currentOrders[key].filter(id => typeof id === 'string' && id !== '' && id !== sourceId)
        if (list.length > 0) nextOrders[key] = list
      }
      const nextParents = { ...forest.customParents }
      const nativeForest = workspaceTreeOf(items, false)
      const nativeParent = nativeForest.map.has(sourceId) ? nativeForest.map.get(sourceId).parent : null
      const putUnder = (parentId) => {
        if (parentId === null) {
          // Root level: a native child needs an explicit null override so it
          // does not fall back under its folder parent; a native root needs none.
          if (nativeParent !== null) nextParents[sourceId] = null
          else delete nextParents[sourceId]
        } else {
          nextParents[sourceId] = parentId
        }
      }
      if (zone === 'into') {
        putUnder(targetId)
        const list = relationSiblingList(forest, targetId, currentOrders).filter(id => id !== sourceId)
        list.push(sourceId)
        nextOrders[targetId] = list
        return { ok: true, parents: nextParents, orders: nextOrders, parentId: targetId }
      }
      const targetParent = Object.prototype.hasOwnProperty.call(forest.effectiveParents, targetId) ? forest.effectiveParents[targetId] : null
      if (targetParent !== null) {
        if (descendants.has(targetParent)) return { ok: false, code: 'E_DESCENDANT' }
      }
      putUnder(targetParent)
      const parentKey = targetParent === null ? '' : targetParent
      const list = relationSiblingList(forest, parentKey, currentOrders).filter(id => id !== sourceId)
      const at = list.indexOf(targetId)
      if (at < 0) return { ok: false, code: 'E_TARGET_MISSING' }
      list.splice(zone === 'before' ? at : at + 1, 0, sourceId)
      nextOrders[parentKey] = list
      return { ok: true, parents: nextParents, orders: nextOrders, parentId: targetParent }
    }
    function persistRelationDrag(nextParents, nextOrders) {
      // Order is written first so a failed parent write can never leave an
      // in-memory half state pretending to be persisted.
      try {
        window.localStorage.setItem(RELATION_ORDER_KEY, JSON.stringify({ version: 1, orders: nextOrders }))
        window.localStorage.setItem(RELATION_KEY, JSON.stringify({ version: 1, parents: nextParents }))
      } catch (error) {
        const failure = relationFailure('E_STORAGE')
        failure.cause = error
        throw failure
      }
      relationOrders = nextOrders
      relationParents = nextParents
      notify()
      scheduleSync()
      return { parents: nextParents, orders: nextOrders }
    }
    let dialogBusy = false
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
    function applyEntryPatch(next, workspaceId, patch) {
      const merged = { ...entryOf(workspaceId), ...patch }
      for (const key of Object.keys(merged)) {
        if (merged[key] === null || merged[key] === undefined || merged[key] === '') delete merged[key]
      }
      if (Object.keys(merged).length === 0) delete next[workspaceId]
      else next[workspaceId] = merged
    }
    function updateEntry(workspaceId, patch) {
      const next = { ...entries }
      applyEntryPatch(next, workspaceId, patch)
      entries = next
      writeEntries(next)
      notify()
    }
    function updateEntries(patches) {
      const next = { ...entries }
      let changed = false
      for (const workspaceId of Object.keys(patches || {})) {
        applyEntryPatch(next, workspaceId, patches[workspaceId])
        changed = true
      }
      if (!changed) return
      entries = next
      writeEntries(next)
      notify()
    }
    let dialogReturnFocus = null
    function openDialog(payload) {
      dialogBusy = false
      dialogReturnFocus = document.activeElement
      dialog = payload
      notify()
    }
    function closeDialog() {
      if (dialog === null || dialogBusy) return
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
      if (entry.textColor) {
        setVar(row, '--dws-title', entry.textColor)
        setAttr(row, 'data-dws-text', '1')
      } else {
        if (row.style.getPropertyValue('--dws-title') !== '') row.style.removeProperty('--dws-title')
        dropAttr(row, 'data-dws-text')
      }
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
    /* Follow rows always sit on a dark, project-tinted base, so their white
     * text stays readable whatever the project colour or the app theme is. */
    function followItemBg(color, active) {
      if (typeof color !== 'string' || !color.startsWith('#') || color.length !== 7) {
        return active ? 'rgba(20,22,27,.88)' : 'rgba(20,22,27,.72)'
      }
      return 'color-mix(in srgb, ' + color + ' ' + (active ? 42 : 30) + '%, #14161b)'
    }
    /* Workspace surfaces are mixed onto an opaque sidebar-matched base first,
     * so they no longer pile translucent layers on top of each other. The user
     * can lower their opacity from the appearance palette when wanted. */
    const WORKSPACE_OPACITY_KEY = STORAGE_KEY + '.workspace-opacity'
    const DEFAULT_WORKSPACE_OPACITY = 100
    let workspaceOpacityMap = null
    function normalizeWorkspaceOpacity(value) {
      if (value === null || value === undefined || value === '') return DEFAULT_WORKSPACE_OPACITY
      const text = typeof value === 'number' ? '' : String(value).trim()
      if (typeof value !== 'number' && text === '') return DEFAULT_WORKSPACE_OPACITY
      const number = typeof value === 'number' ? value : Number(text)
      if (!Number.isFinite(number)) return DEFAULT_WORKSPACE_OPACITY
      return Math.max(0, Math.min(100, Math.round(number / 5) * 5))
    }
    function hasOwn(object, key) {
      return Object.prototype.hasOwnProperty.call(object, key)
    }
    /* Opacity is stored per workspace id. Older builds stored one shared
     * number under the same key; it is migrated lazily to every current
     * workspace the first time any workspace changes its own value. */
    function readWorkspaceOpacityMap() {
      if (workspaceOpacityMap !== null) return workspaceOpacityMap
      const map = {}
      workspaceOpacityMap = map
      try {
        const raw = window.localStorage.getItem(WORKSPACE_OPACITY_KEY)
        if (raw === null || raw.trim() === '') return map
        const text = raw.trim()
        if (text.startsWith('{')) {
          const parsed = JSON.parse(text)
          const values = parsed !== null && typeof parsed === 'object' && parsed.values !== null && typeof parsed.values === 'object' ? parsed.values : parsed
          if (values !== null && typeof values === 'object' && !Array.isArray(values)) {
            for (const key of Object.keys(values)) {
              if (key === '*' || /^[0-9a-f-]{8,}$/i.test(key)) map[key] = normalizeWorkspaceOpacity(values[key])
            }
          }
        } else {
          const legacy = normalizeWorkspaceOpacity(text)
          if (legacy !== DEFAULT_WORKSPACE_OPACITY) map['*'] = legacy
        }
      } catch (error) { /* storage unavailable or malformed */ }
      return map
    }
    function writeWorkspaceOpacityMap() {
      const map = readWorkspaceOpacityMap()
      const values = {}
      for (const key of Object.keys(map)) {
        const value = normalizeWorkspaceOpacity(map[key])
        if (key === '*' || value !== DEFAULT_WORKSPACE_OPACITY) values[key] = value
        else delete map[key]
      }
      try {
        if (Object.keys(values).length === 0) window.localStorage.removeItem(WORKSPACE_OPACITY_KEY)
        else window.localStorage.setItem(WORKSPACE_OPACITY_KEY, JSON.stringify({ version: 1, values }))
      } catch (error) { /* storage unavailable */ }
    }
    function materializeLegacyWorkspaceOpacity(workspaceId, legacy) {
      const map = readWorkspaceOpacityMap()
      for (const item of workspaceItems()) {
        if (item !== null && item !== undefined && typeof item.workspaceId === 'string' && item.workspaceId !== '') {
          if (!hasOwn(map, item.workspaceId)) map[item.workspaceId] = legacy
        }
      }
      if (typeof workspaceId === 'string' && workspaceId !== '' && !hasOwn(map, workspaceId)) map[workspaceId] = legacy
    }
    function readWorkspaceOpacity(workspaceId) {
      const map = readWorkspaceOpacityMap()
      if (typeof workspaceId === 'string' && workspaceId !== '' && hasOwn(map, workspaceId)) return map[workspaceId]
      if (hasOwn(map, '*')) return map['*']
      return DEFAULT_WORKSPACE_OPACITY
    }
    function defaultWorkspaceSurface() {
      return isDarkTheme() ? 'rgb(28, 30, 35)' : 'rgb(249, 250, 251)'
    }
    function workspaceColorOn(color, weight, surface, opacity) {
      if (typeof color !== 'string' || !color.startsWith('#') || color.length !== 7) return 'transparent'
      if (opacity <= 0) return 'transparent'
      const base = surface || defaultWorkspaceSurface()
      /* The opaque end must read as a real coloured card, not a faint dark
       * wash that lets the wallpaper look as if it is showing through. Keep
       * it fully opaque and raise the colour share; the slider then mixes
       * this solid endpoint with transparency as it moves below 100%. */
      const solidWeight = Math.min(94, weight + 24)
      const solid = 'color-mix(in srgb, ' + color + ' ' + solidWeight + '%, ' + base + ')'
      if (opacity >= 100) return solid
      return 'color-mix(in srgb, ' + solid + ' ' + opacity + '%, transparent)'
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
        syncFollowPanel()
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
        const relationForest = relationForestOf(workspaceItems(), relationParents, false)
        const relationCount = Object.keys(relationForest.customParents).length
        const payload = JSON.stringify({ rows: rows.length, groups: groupCount, decorated, active: activeWorkspaceId(), picker, chips, inputChips, colors, relations: relationCount, relationEdges: relationForest.customParents })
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
          relations: relationCount,
          relationEdges: relationForest.customParents,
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
    function tintOf(color, active, surface = '', opacity = 100) {
      const weight = isDarkTheme() ? (active ? 30 : 18) : (active ? 24 : 14)
      return workspaceColorOn(color, weight, surface, opacity)
    }
    function lineOf(color, active) {
      if (typeof color !== 'string' || color.charAt(0) !== '#') return 'transparent'
      return 'color-mix(in srgb, ' + color + ' ' + (active ? 78 : 38) + '%, transparent)'
    }
    /* One main workspace plus its sub-workspaces is painted as one solid card:
     * a coloured surface, a soft accent stripe and a crisp outline. */
    function familyBgOf(color, surface = '', opacity = 100) {
      const weight = isDarkTheme() ? 20 : 14
      return workspaceColorOn(color, weight, surface, opacity)
    }
    function familyLineOf(color, surface = '', opacity = 100) {
      return workspaceColorOn(color, 74, surface, opacity)
    }
    function familyBorderOf(color, surface = '', opacity = 100) {
      return workspaceColorOn(color, 42, surface, opacity)
    }
    function selectOf(color, surface = '', opacity = 100) {
      return workspaceColorOn(color, isDarkTheme() ? 36 : 26, surface, opacity)
    }
    function activeBgOf(color, surface = '', opacity = 100) {
      return workspaceColorOn(color, isDarkTheme() ? 46 : 34, surface, opacity)
    }
    let groupCount = 0
    const RELATION_ANIM_MS = 180
    const RELATION_ANIM_EASING = 'cubic-bezier(0.2, 0, 0, 1)'
    const relationHiddenTargets = new Map()
    const relationHiddenAnimations = new Map()
    function relationMotionAvailable(section) {
      return typeof section.animate === 'function'
        && typeof section.getBoundingClientRect === 'function'
        && typeof window.getComputedStyle === 'function'
    }
    function cancelRelationAnimation(section) {
      const animation = relationHiddenAnimations.get(section)
      if (animation === undefined) return
      relationHiddenAnimations.delete(section)
      dropAttr(section, 'data-dws-relation-anim')
      try { animation.cancel() } catch (error) { /* already finished */ }
    }
    function clearRelationHiddenState(section) {
      cancelRelationAnimation(section)
      relationHiddenTargets.delete(section)
      dropAttr(section, 'data-dws-relation-hidden')
    }
    function resetRelationHiddenStates(sections) {
      const nodes = new Set(sections)
      for (const section of relationHiddenTargets.keys()) nodes.add(section)
      for (const section of relationHiddenAnimations.keys()) nodes.add(section)
      for (const section of nodes) clearRelationHiddenState(section)
    }
    function finishRelationAnimation(section, animation, hidden) {
      if (relationHiddenAnimations.get(section) !== animation) return
      relationHiddenAnimations.delete(section)
      dropAttr(section, 'data-dws-relation-anim')
      try { animation.cancel() } catch (error) { /* already finished */ }
      if (hidden) {
        /* The closing row kept its old card paint while fading; drop it once invisible. */
        clearRelationProjection(section)
        setAttr(section, 'data-dws-relation-hidden', '1')
      } else {
        dropAttr(section, 'data-dws-relation-hidden')
      }
    }
    function playRelationAnimation(section, shouldHide) {
      if (!relationMotionAvailable(section)) {
        if (shouldHide) setAttr(section, 'data-dws-relation-hidden', '1')
        else dropAttr(section, 'data-dws-relation-hidden')
        return
      }
      cancelRelationAnimation(section)
      const px = value => (Number.isFinite(value) ? Math.max(0, value) : 0)
      if (shouldHide) {
        const rect = section.getBoundingClientRect()
        const computed = window.getComputedStyle(section)
        const fromHeight = px(rect && rect.height)
        const fromOpacity = Number.isFinite(parseFloat(computed.opacity)) ? parseFloat(computed.opacity) : 1
        const fromTop = px(parseFloat(computed.marginTop))
        const fromBottom = px(parseFloat(computed.marginBottom))
        setAttr(section, 'data-dws-relation-hidden', '1')
        if (fromHeight <= 0) return
        setAttr(section, 'data-dws-relation-anim', 'closing')
        const animation = section.animate([
          { height: fromHeight + 'px', opacity: fromOpacity, marginTop: fromTop + 'px', marginBottom: fromBottom + 'px' },
          { height: '0px', opacity: 0, marginTop: '0px', marginBottom: '0px' },
        ], { duration: RELATION_ANIM_MS, easing: RELATION_ANIM_EASING, fill: 'forwards' })
        relationHiddenAnimations.set(section, animation)
        animation.addEventListener('finish', () => finishRelationAnimation(section, animation, true))
        return
      }
      dropAttr(section, 'data-dws-relation-hidden')
      setAttr(section, 'data-dws-relation-anim', 'opening')
      const computed = window.getComputedStyle(section)
      const rect = section.getBoundingClientRect()
      const toHeight = px(rect && rect.height)
      const toOpacity = Number.isFinite(parseFloat(computed.opacity)) ? parseFloat(computed.opacity) : 1
      const toTop = px(parseFloat(computed.marginTop))
      const toBottom = px(parseFloat(computed.marginBottom))
      if (toHeight <= 0) {
        dropAttr(section, 'data-dws-relation-anim')
        return
      }
      const animation = section.animate([
        { height: '0px', opacity: 0, marginTop: '0px', marginBottom: '0px' },
        { height: toHeight + 'px', opacity: toOpacity, marginTop: toTop + 'px', marginBottom: toBottom + 'px' },
      ], { duration: RELATION_ANIM_MS, easing: RELATION_ANIM_EASING, fill: 'forwards' })
      relationHiddenAnimations.set(section, animation)
      animation.addEventListener('finish', () => finishRelationAnimation(section, animation, false))
    }
    function applyRelationHiddenState(section, shouldHide) {
      const knownState = relationHiddenTargets.has(section)
      const wasHidden = relationHiddenTargets.get(section) === true
      relationHiddenTargets.set(section, shouldHide)
      if (!knownState || wasHidden === shouldHide) {
        if (shouldHide) setAttr(section, 'data-dws-relation-hidden', '1')
        else dropAttr(section, 'data-dws-relation-hidden')
        return
      }
      playRelationAnimation(section, shouldHide)
    }
    function clearRelationProjection(section) {
      dropAttr(section, 'data-dws-relation-parent')
      dropAttr(section, 'data-dws-relation-depth')
      dropAttr(section, 'data-dws-relation-child')
      dropAttr(section, 'data-dws-relation-hidden')
      dropAttr(section, 'data-dws-rel-family')
      dropAttr(section, 'data-dws-rel-family-start')
      dropAttr(section, 'data-dws-rel-family-end')
      dropAttr(section, 'data-dws-rel-family-continued')
      dropAttr(section, 'data-dws-rel-family-root')
      if (section.style.getPropertyValue('--dws-rel-line') !== '') section.style.removeProperty('--dws-rel-line')
      if (section.style.getPropertyValue('--dws-rel-depth') !== '') section.style.removeProperty('--dws-rel-depth')
      if (section.style.getPropertyValue('--dws-family-bg') !== '') section.style.removeProperty('--dws-family-bg')
      if (section.style.getPropertyValue('--dws-family-line') !== '') section.style.removeProperty('--dws-family-line')
      if (section.style.getPropertyValue('--dws-family-border') !== '') section.style.removeProperty('--dws-family-border')
      if (section.style.order !== '') section.style.order = ''
    }
    const RELATION_PROJECTION_ATTRS = [
      'data-dws-relation-parent', 'data-dws-relation-depth', 'data-dws-relation-child',
      'data-dws-rel-family', 'data-dws-rel-family-start', 'data-dws-rel-family-end',
      'data-dws-rel-family-continued', 'data-dws-rel-family-root',
    ]
    const RELATION_PROJECTION_VARS = [
      '--dws-rel-line', '--dws-rel-depth', '--dws-family-bg', '--dws-family-line', '--dws-family-border',
    ]
    function snapshotRelationProjection(section) {
      const attrs = {}
      for (const name of RELATION_PROJECTION_ATTRS) attrs[name] = section.getAttribute(name)
      const vars = {}
      for (const name of RELATION_PROJECTION_VARS) vars[name] = section.style.getPropertyValue(name)
      return { attrs, vars, order: section.style.order }
    }
    function restoreRelationProjection(section, snapshot) {
      if (snapshot === undefined) return
      for (const [name, value] of Object.entries(snapshot.attrs)) {
        if (value === null) dropAttr(section, name)
        else setAttr(section, name, value)
      }
      for (const [name, value] of Object.entries(snapshot.vars)) {
        if (value === '') section.style.removeProperty(name)
        else section.style.setProperty(name, value)
      }
      section.style.order = snapshot.order
    }
    function syncRelationLayout(sections) {
      const surface = workspaceSurfaceColor()
      const known = new Map()
      const projectionSnapshots = new Map()
      for (let index = 0; index < sections.length; index += 1) {
        const section = sections[index]
        /* Keep the old family card paint on rows that are still fading out. */
        if (section.getAttribute('data-dws-relation-anim') !== 'closing') {
          projectionSnapshots.set(section, snapshotRelationProjection(section))
          clearRelationProjection(section)
        }
        const head = groupHead(section)
        if (head !== null && !known.has(head.workspaceId)) known.set(head.workspaceId, section)
      }
      for (const stale of document.querySelectorAll('[data-dws-rel-list], [data-dws-rel-flatten]')) {
        dropAttr(stale, 'data-dws-rel-list')
        dropAttr(stale, 'data-dws-rel-flatten')
      }
      const items = workspaceItems()
      const forest = relationForestOf(items, relationParents, false, relationOrders)
      const hasRelations = Object.keys(forest.customParents).length > 0
      const hasOrders = Object.keys(relationOrders).some(key => Array.isArray(relationOrders[key])
        && relationOrders[key].some(id => forest.map.has(id)))
      if ((!hasRelations && !hasOrders) || known.size === 0) {
        resetRelationHiddenStates(sections)
        for (const section of sections) clearRelationProjection(section)
        removeRelationToggles()
        return
      }
      /* Collapsing a workspace in the sidebar hides its logical descendants:
       * the sub-workspaces are painted by this plugin, so the native tree alone
       * would leave them on screen underneath a collapsed parent. */
      /* Native parents follow the host's own expand/collapse state. A leaf row
       * reports aria-expanded="false" merely because its folder icon is closed,
       * and has no host collapse action, so a leaf that owns logical children
       * gets the plugin's explicit caret (default expanded, state persisted). */
      const nativeParents = new Set()
      for (const node of workspaceTreeOf(items, false).map.values()) {
        if (typeof node.parent === 'string' && node.parent !== '') nativeParents.add(node.parent)
      }
      const togglingParents = new Set()
      for (const [id, node] of forest.map) {
        if (!known.has(id) || nativeParents.has(id)) continue
        if (Array.isArray(node.children) && node.children.length > 0) togglingParents.add(id)
      }
      const collapsed = new Set()
      for (const [id, section] of known) {
        if (nativeParents.has(id)) {
          const head = groupHead(section)
          if (head !== null && head.row.getAttribute('aria-expanded') === 'false') collapsed.add(id)
        } else if (togglingParents.has(id) && relationCollapsed.has(id)) {
          collapsed.add(id)
        }
      }
      const hidden = new Set()
      if (collapsed.size > 0) {
        for (const id of known.keys()) {
          const seen = new Set()
          let cursor = Object.prototype.hasOwnProperty.call(forest.effectiveParents, id) ? forest.effectiveParents[id] : null
          while (typeof cursor === 'string' && cursor !== '' && !seen.has(cursor)) {
            seen.add(cursor)
            if (collapsed.has(cursor)) {
              hidden.add(id)
              break
            }
            cursor = Object.prototype.hasOwnProperty.call(forest.effectiveParents, cursor) ? forest.effectiveParents[cursor] : null
          }
        }
      }
      const domRank = new Map()
      for (let index = 0; index < sections.length; index += 1) {
        const head = groupHead(sections[index])
        if (head !== null && !domRank.has(head.workspaceId)) domRank.set(head.workspaceId, index)
      }
      const rank = id => domRank.has(id) ? domRank.get(id) : sections.length + forest.order.findIndex(item => item.workspaceId === id)
      const byPositionThenDom = parentKey => {
        const list = Array.isArray(relationOrders[parentKey]) ? relationOrders[parentKey] : []
        const position = id => {
          const index = list.indexOf(id)
          return index < 0 ? Number.MAX_SAFE_INTEGER : index
        }
        return (a, b) => {
          const left = position(a.id)
          const right = position(b.id)
          if (left !== right) return left - right
          return rank(a.id) - rank(b.id)
        }
      }
      const ordered = []
      const walk = (node, depth) => {
        ordered.push({ node, depth })
        const children = node.children.slice().sort(byPositionThenDom(node.id))
        for (const child of children) walk(child, depth + 1)
      }
      const roots = forest.roots.slice().sort(byPositionThenDom(''))
      for (const root of roots) walk(root, 0)
      const visible = ordered.filter(entry => known.has(entry.node.id) && !hidden.has(entry.node.id))
      const knownSections = new Set(known.values())
      for (const section of Array.from(relationHiddenTargets.keys())) {
        if (!knownSections.has(section)) clearRelationHiddenState(section)
      }
      for (const section of Array.from(relationHiddenAnimations.keys())) {
        if (!knownSections.has(section)) cancelRelationAnimation(section)
      }
      /* Rows that are about to fade out keep the card paint they had while visible. */
      for (const [id, section] of known) {
        if (relationHiddenTargets.has(section)
          && relationHiddenTargets.get(section) === false
          && hidden.has(id)
          && relationMotionAvailable(section)) {
          restoreRelationProjection(section, projectionSnapshots.get(section))
        }
      }
      let ordinal = 0
      for (const { node, depth } of visible) {
        const section = known.get(node.id)
        if (section === undefined) continue
        ordinal += 1
        setAttr(section, 'data-dws-relation-depth', String(depth))
        if (section.style.getPropertyValue('--dws-rel-depth') !== String(depth)) section.style.setProperty('--dws-rel-depth', String(depth))
        if (node.parent !== null) {
          const parentEntry = effectiveEntry(node.parent)
          setAttr(section, 'data-dws-relation-parent', node.parent)
          setAttr(section, 'data-dws-relation-child', '1')
          const line = lineOf(parentEntry.color, false)
          if (section.style.getPropertyValue('--dws-rel-line') !== line) section.style.setProperty('--dws-rel-line', line)
        }
        const value = String(ordinal)
        if (section.style.order !== value) section.style.order = value
      }
      /* A parent workspace becomes one card with its sub-workspaces: every
       * visible member shares the root's solid colour, card outline and accent
       * stripe, glued together without gaps. A parent whose children are all
       * collapsed still keeps its own card so the parent never loses its shape. */
      const familyRootOf = node => {
        const seen = new Set()
        let cursor = node
        while (cursor.parent !== null && typeof cursor.parent === 'string' && !seen.has(cursor.parent)) {
          seen.add(cursor.parent)
          const parentNode = forest.map.get(cursor.parent)
          if (parentNode === undefined) break
          cursor = parentNode
        }
        return cursor.id
      }
      const groups = new Map()
      for (const entry of visible) {
        const rootId = familyRootOf(entry.node)
        if (!known.has(rootId) || hidden.has(rootId)) continue
        if (!groups.has(rootId)) groups.set(rootId, [])
        groups.get(rootId).push(entry.node.id)
      }
      for (const [rootId, ids] of groups) {
        const rootNode = forest.map.get(rootId)
        const hasChildren = rootNode !== undefined && Array.isArray(rootNode.children) && rootNode.children.length > 0
        if (ids.length < 2 && !hasChildren) continue
        const color = effectiveEntry(rootId).color
        for (let index = 0; index < ids.length; index += 1) {
          const id = ids[index]
          const section = known.get(id)
          if (section === undefined) continue
          const opacity = readWorkspaceOpacity(id)
          const bg = familyBgOf(color, surface, opacity)
          const line = familyLineOf(color, surface, opacity)
          const border = familyBorderOf(color, surface, opacity)
          setAttr(section, 'data-dws-rel-family', '1')
          if (index === 0) {
            setAttr(section, 'data-dws-rel-family-start', '1')
            setAttr(section, 'data-dws-rel-family-root', '1')
          }
          if (index > 0) setAttr(section, 'data-dws-rel-family-continued', '1')
          if (index === ids.length - 1) setAttr(section, 'data-dws-rel-family-end', '1')
          if (section.style.getPropertyValue('--dws-family-bg') !== bg) section.style.setProperty('--dws-family-bg', bg)
          if (section.style.getPropertyValue('--dws-family-line') !== line) section.style.setProperty('--dws-family-line', line)
          if (section.style.getPropertyValue('--dws-family-border') !== border) section.style.setProperty('--dws-family-border', border)
        }
      }
      /* Apply visibility last: an opening row must be measured after its final
       * card paint and order are in place, otherwise the transition jumps. */
      for (const [id, section] of known) applyRelationHiddenState(section, hidden.has(id))
      const pivot = sections.length > 0 ? sections[0] : null
      if (pivot === null || pivot.parentElement === null) {
        resetRelationHiddenStates(sections)
        for (const section of sections) clearRelationProjection(section)
        removeRelationToggles()
        return
      }
      let common = pivot.parentElement
      while (common !== null && common !== document.body && common !== document.documentElement) {
        let containsAll = true
        for (const section of sections) {
          if (section === common || common.contains(section)) continue
          containsAll = false
          break
        }
        if (containsAll) break
        common = common.parentElement
      }
      if (common === null || common === document.body) {
        resetRelationHiddenStates(sections)
        for (const section of sections) clearRelationProjection(section)
        removeRelationToggles()
        return
      }
      setAttr(common, 'data-dws-rel-list', '1')
      for (const section of sections) {
        let cursor = section.parentElement
        while (cursor !== null && cursor !== common) {
          if (!cursor.matches('div[class*="' + GROUP_CLASS + '"]')) setAttr(cursor, 'data-dws-rel-flatten', '1')
          cursor = cursor.parentElement
        }
      }
      const subCounts = new Map()
      const countKnownDescendants = node => {
        let total = 0
        for (const child of node.children) {
          total += countKnownDescendants(child) + (known.has(child.id) ? 1 : 0)
        }
        subCounts.set(node.id, total)
        return total
      }
      for (const root of forest.roots) countKnownDescendants(root)
      syncRelationToggles(known, togglingParents, collapsed, subCounts)
    }
    function clearRelationToggle(node) {
      dropAttr(node, 'data-dws-ws-toggle')
      dropAttr(node, 'data-dws-toggle-glyph')
      dropAttr(node, 'data-dws-toggle-expanded')
      dropAttr(node, 'data-dws-toggle-count')
      dropAttr(node, 'title')
      if (node.style.getPropertyValue('--dws-count-bg') !== '') node.style.removeProperty('--dws-count-bg')
      if (node.style.getPropertyValue('--dws-count-fg') !== '') node.style.removeProperty('--dws-count-fg')
      for (const badge of node.querySelectorAll('[data-dws-ws-count]')) badge.remove()
    }
    function removeRelationToggles() {
      for (const node of document.querySelectorAll('[data-dws-ws-toggle]')) {
        if (node.className === 'dws-wsToggle') node.remove()
        else clearRelationToggle(node)
      }
    }
    /* The collapse caret lives on the workspace avatar itself: no separate
     * button beside the icon. Hovering or clicking the avatar uses the
     * caret's expand/collapse action. */
    function syncRelationToggles(known, togglingParents, collapsed, subCounts) {
      const wantedAvatars = new Set()
      for (const id of togglingParents) {
        const section = known.get(id)
        if (section === undefined) continue
        const head = groupHead(section)
        if (head === null) continue
        const avatar = folderSpan(head.row)
        if (avatar === null || avatar === undefined) continue
        wantedAvatars.add(avatar)
        setAttr(avatar, 'data-dws-ws-toggle', id)
        const isCollapsed = collapsed.has(id)
        const expandedText = isCollapsed ? 'false' : 'true'
        setAttr(avatar, 'data-dws-toggle-expanded', expandedText)
        const label = translate(isCollapsed ? 'relation.expand' : 'relation.collapse')
        setAttr(avatar, 'aria-label', label)
        setAttr(avatar, 'title', label)
        setAttr(avatar, 'data-dws-toggle-glyph', isCollapsed ? '▸' : '▾')
        const count = subCounts instanceof Map && subCounts.has(id) ? subCounts.get(id) : 0
        const countEntry = effectiveEntry(id)
        const countBg = typeof countEntry.color === 'string' && countEntry.color !== '' ? countEntry.color : '#4C8DFF'
        setVar(avatar, '--dws-count-bg', countBg)
        setVar(avatar, '--dws-count-fg', luminanceOf(countBg) > 0.55 ? '#101418' : '#ffffff')
        setAttr(avatar, 'data-dws-toggle-count', String(count))
        let badge = avatar.querySelector('[data-dws-ws-count]')
        if (badge === null || badge === undefined) {
          badge = document.createElement('span')
          badge.className = 'dws-wsCount'
          badge.setAttribute('data-dws-ws-count', '1')
          badge.setAttribute('aria-hidden', 'true')
          avatar.appendChild(badge)
        }
        const countText = String(count)
        if (badge.textContent !== countText) badge.textContent = countText
      }
      for (const node of document.querySelectorAll('[data-dws-ws-toggle]')) {
        if (node.className === 'dws-wsToggle') node.remove()
        else if (!wantedAvatars.has(node)) clearRelationToggle(node)
      }
    }

    function syncGroups() {
      const sections = groupSections()
      groupCount = sections.length
      const surface = workspaceSurfaceColor()
      for (const section of sections) {
        const head = groupHead(section)
        if (head === null) {
          dropAttr(section, 'data-dws-group')
          dropAttr(section, 'data-dws-group-active')
          if (section.style.getPropertyValue('--dws-group-tint') !== '') section.style.removeProperty('--dws-group-tint')
          if (section.style.getPropertyValue('--dws-group-line') !== '') section.style.removeProperty('--dws-group-line')
          if (section.style.getPropertyValue('--dws-group-select') !== '') section.style.removeProperty('--dws-group-select')
          if (section.style.getPropertyValue('--dws-group-active-bg') !== '') section.style.removeProperty('--dws-group-active-bg')
          continue
        }
        const entry = effectiveEntry(head.workspaceId)
        const opacity = readWorkspaceOpacity(head.workspaceId)
        const active = isActiveFolder(folderSpan(head.row))
        const tint = tintOf(entry.color, active, surface, opacity)
        const line = workspaceColorOn(entry.color, active ? 78 : 38, surface, opacity)
        const select = selectOf(entry.color, surface, opacity)
        const activeBg = activeBgOf(entry.color, surface, opacity)
        setAttr(section, 'data-dws-group', '1')
        setAttr(section, 'data-dws-group-active', active ? '1' : '0')
        if (section.style.getPropertyValue('--dws-group-tint') !== tint) section.style.setProperty('--dws-group-tint', tint)
        if (section.style.getPropertyValue('--dws-group-line') !== line) section.style.setProperty('--dws-group-line', line)
        if (section.style.getPropertyValue('--dws-group-select') !== select) section.style.setProperty('--dws-group-select', select)
        if (section.style.getPropertyValue('--dws-group-active-bg') !== activeBg) section.style.setProperty('--dws-group-active-bg', activeBg)
      }
      syncRelationLayout(sections)
      for (const legacy of document.querySelectorAll('[data-dws-running-panel]')) legacy.remove()
    }

    /* ------------------------------------------------------ running sessions */
    function sessionStatusMap() {
      const ui = serviceOf('uiSession')
      const store = ui !== null && ui !== undefined ? ui.sessionStatus : null
      if (store === null || store === undefined || typeof store.getSnapshot !== 'function') return null
      const snapshot = store.getSnapshot()
      return snapshot !== null && snapshot !== undefined && typeof snapshot.get === 'function' ? snapshot : null
    }
    function domSessionTitle(sessionId) {
      const key = 'session:' + String(sessionId)
      const rows = document.querySelectorAll('[data-row-key^="session:"]')
      for (const row of rows) {
        if (row.getAttribute('data-row-key') !== key) continue
        const text = titleOfRow(row)
        if (text !== null) return text
      }
      return null
    }
    function pendingKindOf(pending) {
      if (typeof pending === 'string') return pending
      if (pending !== null && pending !== undefined && typeof pending === 'object' && typeof pending.kind === 'string') return pending.kind
      return ''
    }
    function pendingLabelOf(pending) {
      const kind = pendingKindOf(pending)
      if (kind === 'approval') return translate('runningApproval')
      if (kind === 'plan-review') return translate('runningPlanReview')
      if (kind === 'question') return translate('runningQuestion')
      return translate('runningWaiting')
    }
    /* ------------------------------------------------- followed conversations */
    /* A dedicated attention area above the project list. Every conversation that
     * currently needs the user (waiting for a reply, running, or finished with
     * an unread completion) is collected here. Once opened, a conversation stays
     * visible while it is the current one and is dropped from this area as soon
     * as the user moves on and it no longer needs attention. */
    const FOLLOW_PANEL_ATTR = 'data-dws-follow-panel'
    const FOLLOW_STORAGE_KEY = STORAGE_KEY + '.follow'
    const FOLLOW_COLLAPSED_KEY = STORAGE_KEY + '.follow.collapsed'
    const FOLLOW_GROUPS = ['waiting', 'running', 'unread', 'current']
    const FOLLOW_GROUP_LABEL = {
      waiting: 'followWaiting',
      running: 'followRunning',
      unread: 'followUnread',
      current: 'followCurrent',
    }
    /* One colour per followed group, chosen by the user; defaults keep the
     * previous palette. Overrides are stored as a small kind -> hex map. */
    const FOLLOW_COLORS_KEY = STORAGE_KEY + '.follow.colors'
    const FOLLOW_DEFAULT_COLORS = { waiting: '#E8A317', running: '#4C8DFF', unread: '#12B886', current: '#9AA3B2' }
    const FOLLOW_COLOR_PRESETS = ['#E8A317', '#F76707', '#FA5252', '#E64980', '#BE4BDB', '#7950F2',
      '#4C8DFF', '#228BE6', '#15AABF', '#12B886', '#40C057', '#9AA3B2']
    let followColorOverrides = null
    let followPaletteOpen = false
    let pendingFollowReset = null
    function normalizeFollowColor(value) {
      if (typeof value !== 'string') return null
      const text = value.trim().toLowerCase()
      if (/^#[0-9a-f]{6}$/.test(text)) return text
      if (/^#[0-9a-f]{3}$/.test(text)) {
        return '#' + text.charAt(1) + text.charAt(1) + text.charAt(2) + text.charAt(2) + text.charAt(3) + text.charAt(3)
      }
      return null
    }
    function readFollowColorOverrides() {
      if (followColorOverrides !== null) return followColorOverrides
      followColorOverrides = {}
      try {
        const raw = JSON.parse(window.localStorage.getItem(FOLLOW_COLORS_KEY) || '{}')
        if (raw !== null && typeof raw === 'object' && !Array.isArray(raw)) {
          for (const kind of FOLLOW_GROUPS) {
            const color = normalizeFollowColor(raw[kind])
            if (color !== null) followColorOverrides[kind] = color
          }
        }
      } catch (error) { /* storage unavailable */ }
      return followColorOverrides
    }
    function followColorOf(kind) {
      const overrides = readFollowColorOverrides()
      return overrides[kind] || FOLLOW_DEFAULT_COLORS[kind] || '#9AA3B2'
    }
    function writeFollowColorOverrides() {
      try {
        const raw = {}
        const overrides = readFollowColorOverrides()
        for (const kind of FOLLOW_GROUPS) if (overrides[kind] !== undefined) raw[kind] = overrides[kind]
        if (Object.keys(raw).length === 0) window.localStorage.removeItem(FOLLOW_COLORS_KEY)
        else window.localStorage.setItem(FOLLOW_COLORS_KEY, JSON.stringify(raw))
      } catch (error) { /* storage unavailable */ }
    }
    function applyFollowColors(panel) {
      if (panel === null || panel === undefined) return
      const overrides = readFollowColorOverrides()
      for (const node of panel.querySelectorAll('[data-dws-follow-group]')) {
        const kind = node.getAttribute('data-dws-follow-group')
        if (FOLLOW_GROUPS.indexOf(kind) >= 0) node.style.setProperty('--dws-follow-accent', followColorOf(kind))
      }
      for (const row of panel.querySelectorAll('[data-dws-follow-color-row]')) {
        const kind = row.getAttribute('data-dws-follow-color-row')
        if (FOLLOW_GROUPS.indexOf(kind) < 0) continue
        const color = followColorOf(kind)
        row.style.setProperty('--dws-follow-accent', color)
        for (const swatch of row.querySelectorAll('[data-dws-follow-swatch]')) {
          const swatchColor = swatch.getAttribute('data-dws-follow-color') || ''
          swatch.setAttribute('aria-pressed', swatchColor.toLowerCase() === color.toLowerCase() ? 'true' : 'false')
        }
        const input = row.querySelector('[data-dws-follow-color-input]')
        if (input !== null && document.activeElement !== input) input.value = color
        const reset = row.querySelector('[data-dws-follow-color-reset]')
        if (reset !== null) reset.disabled = overrides[kind] === undefined
      }
    }
    function applyWorkspaceOpacityUI(panel, workspaceId) {
      if (panel === null || panel === undefined) return
      const opacity = readWorkspaceOpacity(workspaceId)
      const activeElement = typeof document !== 'undefined' ? document.activeElement : null
      for (const row of panel.querySelectorAll('[data-dws-opacity-row]')) {
        const input = row.querySelector('[data-dws-opacity-input]')
        if (input !== null) {
          if (activeElement !== input) input.value = String(opacity)
          input.setAttribute('aria-valuetext', String(opacity) + '%')
          input.style.setProperty('--dws-opacity-fill', String(opacity) + '%')
        }
        const value = row.querySelector('[data-dws-opacity-value]')
        if (value !== null) value.textContent = String(opacity) + '%'
        const reset = row.querySelector('[data-dws-opacity-reset]')
        if (reset !== null) reset.disabled = opacity === DEFAULT_WORKSPACE_OPACITY
      }
    }
    function setWorkspaceOpacity(workspaceId, value) {
      if (typeof workspaceId !== 'string' || workspaceId === '') return DEFAULT_WORKSPACE_OPACITY
      const map = readWorkspaceOpacityMap()
      const previous = readWorkspaceOpacity(workspaceId)
      if (hasOwn(map, '*')) {
        const legacy = map['*']
        delete map['*']
        materializeLegacyWorkspaceOpacity(workspaceId, legacy)
      }
      const next = normalizeWorkspaceOpacity(value)
      if (next === DEFAULT_WORKSPACE_OPACITY) delete map[workspaceId]
      else map[workspaceId] = next
      writeWorkspaceOpacityMap()
      if (next !== previous) scheduleSync()
      return next
    }
    function refreshFollowColors() {
      applyFollowColors(document.querySelector('[' + FOLLOW_PANEL_ATTR + ']'))
    }
    function setFollowColor(kind, value) {
      if (FOLLOW_GROUPS.indexOf(kind) < 0) return
      const color = normalizeFollowColor(value)
      if (color === null) return
      const overrides = readFollowColorOverrides()
      if (color === FOLLOW_DEFAULT_COLORS[kind]) delete overrides[kind]
      else overrides[kind] = color
      writeFollowColorOverrides()
      refreshFollowColors()
    }
    function resetFollowColor(kind) {
      if (FOLLOW_GROUPS.indexOf(kind) < 0) return
      const overrides = readFollowColorOverrides()
      if (overrides[kind] === undefined) return
      delete overrides[kind]
      writeFollowColorOverrides()
      refreshFollowColors()
    }
    let followedSet = null
    let followCollapsedValue = null
    function readFollowedSet() {
      if (followedSet !== null) return followedSet
      followedSet = new Map()
      try {
        const raw = JSON.parse(window.localStorage.getItem(FOLLOW_STORAGE_KEY) || '[]')
        if (Array.isArray(raw)) {
          for (const item of raw) {
            if (typeof item === 'string') followedSet.set(item, { since: 0 })
            else if (item !== null && item !== undefined && typeof item.id === 'string') {
              followedSet.set(item.id, { since: typeof item.since === 'number' ? item.since : 0 })
            }
          }
        }
      } catch (error) { /* storage unavailable */ }
      return followedSet
    }
    function writeFollowedSet() {
      try {
        const rows = []
        for (const [id, info] of readFollowedSet()) rows.push({ id, since: info.since })
        window.localStorage.setItem(FOLLOW_STORAGE_KEY, JSON.stringify(rows))
      } catch (error) { /* storage unavailable */ }
    }
    function followIsCollapsed() {
      if (followCollapsedValue === null) {
        try { followCollapsedValue = window.localStorage.getItem(FOLLOW_COLLAPSED_KEY) === '1' } catch (error) { followCollapsedValue = false }
      }
      return followCollapsedValue
    }
    function followAttentionOf(status) {
      if (status === null || status === undefined || typeof status !== 'object') return null
      if (status.pendingInteraction) {
        return { kind: 'waiting', label: pendingLabelOf(status.pendingInteraction) }
      }
      if (status.running === true) return { kind: 'running', label: '' }
      if (status.completionUnread === true) return { kind: 'unread', label: '' }
      return null
    }
    function sessionListSnapshot() {
      const service = serviceOf('sessions')
      const store = service !== null && service !== undefined ? service.list : null
      if (store === null || store === undefined || typeof store.getSnapshot !== 'function') return null
      const snapshot = store.getSnapshot()
      return snapshot !== null && snapshot !== undefined && snapshot.byId !== undefined ? snapshot : null
    }
    function archivedSessionSet() {
      const set = new Set()
      const service = serviceOf('workspaces')
      const store = service !== null && service !== undefined ? service.list : null
      if (store === null || store === undefined || typeof store.getSnapshot !== 'function') return set
      const snapshot = store.getSnapshot()
      if (snapshot !== null && snapshot !== undefined && Array.isArray(snapshot.archivedSessionIds)) {
        for (const id of snapshot.archivedSessionIds) if (typeof id === 'string') set.add(id)
      }
      return set
    }
    function selectedSessionId(byId) {
      const rows = document.querySelectorAll('[data-row-key^="session:"]')
      for (const row of rows) {
        if (row.getAttribute('aria-selected') !== 'true') continue
        const key = row.getAttribute('data-row-key') || ''
        if (key.indexOf('session:') === 0) return key.slice(8)
      }
      for (const row of rows) {
        const cls = typeof row.className === 'string' ? row.className : ''
        if (cls.indexOf('selected') < 0) continue
        const key = row.getAttribute('data-row-key') || ''
        if (key.indexOf('session:') === 0) return key.slice(8)
      }
      if (byId !== null && byId !== undefined) {
        for (const id of Object.keys(byId)) {
          const record = byId[id]
          if (record !== null && record !== undefined && record.retainedBy !== null && record.retainedBy !== undefined
            && typeof record.retainedBy.mainView === 'number' && record.retainedBy.mainView > 0) return id
        }
      }
      return null
    }
    function followAnchor() {
      const areas = document.querySelectorAll('[data-sidebar-list-area]')
      for (const area of areas) {
        let hasContent = false
        for (const child of area.children) {
          if (child.hasAttribute && child.hasAttribute(FOLLOW_PANEL_ATTR)) continue
          hasContent = true
          break
        }
        if (hasContent) return area
      }
      if (areas.length > 0) return null
      /* Older / minimal markup without the list-area anchor: fall back to the
       * container that holds the project groups. */
      const section = document.querySelector('div[class*="' + GROUP_CLASS + '"]')
      if (section !== null && section.parentElement !== null) return section.parentElement
      return null
    }
    function followTitleOf(id, record) {
      if (record !== null && record !== undefined) {
        const raw = typeof record.title === 'string' ? record.title.trim() : ''
        if (raw !== '') return raw
      }
      const dom = domSessionTitle(id)
      if (dom !== null) return dom
      if (record !== null && record !== undefined && typeof record.displayTitle === 'string' && record.displayTitle.trim() !== '') {
        return record.displayTitle.trim()
      }
      return translate('runningUntitled')
    }
    /* The panel must hide the rows scrolling underneath it. Sidebar theme tokens
     * can be semi-transparent (especially with a wallpaper), so resolve the real
     * stack of ancestor background colours and composite them onto an opaque
     * base; the result is an opaque rgb() colour that works in every theme. */
    function cssColorChannels(value) {
      if (typeof value !== 'string') return null
      const text = value.trim()
      let match = /^rgba?\(\s*([0-9.]+)(%?)[,\s]+([0-9.]+)(%?)[,\s]+([0-9.]+)(%?)(?:[,\s/]+([0-9.]+)(%?))?\s*\)$/i.exec(text)
      if (match !== null) {
        const channels = [0, 1, 2].map(i => {
          const num = parseFloat(match[i * 2 + 1])
          return Math.max(0, Math.min(255, match[i * 2 + 2] === '%' ? num * 2.55 : num))
        })
        let alpha = 1
        if (match[7] !== undefined) {
          alpha = parseFloat(match[7])
          if (match[8] === '%') alpha = alpha / 100
        }
        return [channels[0], channels[1], channels[2], Math.max(0, Math.min(1, alpha))]
      }
      match = /^color\(srgb\s+([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)(?:\s*\/\s*([0-9.]+%?))?\s*\)$/i.exec(text)
      if (match !== null) {
        const channels = [1, 2, 3].map(i => Math.max(0, Math.min(255, parseFloat(match[i]) * 255)))
        let alpha = 1
        if (match[4] !== undefined) alpha = match[4].indexOf('%') >= 0 ? parseFloat(match[4]) / 100 : parseFloat(match[4])
        return [channels[0], channels[1], channels[2], Math.max(0, Math.min(1, alpha))]
      }
      return null
    }
    function followSurfaceColor(anchor) {
      const base = isDarkTheme() ? [28, 30, 35] : [249, 250, 251]
      const layers = []
      let node = anchor
      while (node !== null && node !== undefined && node !== document.documentElement) {
        let background = ''
        try {
          background = typeof window.getComputedStyle === 'function'
            ? window.getComputedStyle(node).backgroundColor
            : ''
        } catch (error) { /* detached node */ }
        const parsed = cssColorChannels(background)
        if (parsed !== null && parsed[3] > 0.005) layers.push(parsed)
        node = node.parentElement
      }
      let out = base.slice()
      for (let i = layers.length - 1; i >= 0; i -= 1) {
        const layer = layers[i]
        const alpha = layer[3]
        out = [0, 1, 2].map(k => Math.round(layer[k] * alpha + out[k] * (1 - alpha)))
      }
      return 'rgb(' + out.join(', ') + ')'
    }
    function workspaceSurfaceColor() {
      if (typeof document === 'undefined') return defaultWorkspaceSurface()
      if (typeof document.querySelector !== 'function') return defaultWorkspaceSurface()
      const anchor = followAnchor()
      return followSurfaceColor(anchor !== null && anchor !== undefined ? anchor : document.body)
    }
    /* Fireworks inside every unread followed item. One shared timer drives all
     * connected canvases; a canvas whose item leaves the DOM is no longer drawn
     * and the timer stops once no canvas is left. */
    const FOLLOW_FIREWORK_COLORS = ['#FFD43B', '#FF922B', '#FF4D6D', '#C77DFF', '#4DABF7', '#63E6BE', '#FFF3BF']
    const followFireworksStates = new WeakMap()
    let followFireworksTimer = 0
    function stopFollowFireworks() {
      if (followFireworksTimer !== 0) {
        window.clearTimeout(followFireworksTimer)
        followFireworksTimer = 0
      }
    }
    function followSparkPalette(canvas) {
      const palette = FOLLOW_FIREWORK_COLORS.slice()
      const parent = canvas.parentElement
      if (parent !== null && parent !== undefined) {
        let accent = ''
        try {
          accent = window.getComputedStyle(parent).getPropertyValue('--dws-follow-accent').trim()
          if (accent !== '' && /^#[0-9a-f]{3,8}$/i.test(accent)) palette.push(accent)
        } catch (error) { /* ignore */ }
      }
      return palette
    }
    function followFireworksState(canvas) {
      let state = followFireworksStates.get(canvas)
      if (state === undefined) {
        state = { ctx: null, w: 0, h: 0, dpr: 1, sparks: [], nextBurst: 0, last: 0 }
        followFireworksStates.set(canvas, state)
      }
      return state
    }
    function resizeFollowFireworks(canvas, state) {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (width <= 0 || height <= 0) return false
      const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1))
      const pixelW = Math.round(width * dpr)
      const pixelH = Math.round(height * dpr)
      if (canvas.width !== pixelW || canvas.height !== pixelH) {
        canvas.width = pixelW
        canvas.height = pixelH
      }
      state.w = width
      state.h = height
      state.dpr = dpr
      if (state.ctx === null) {
        try { state.ctx = canvas.getContext('2d') } catch (error) { state.ctx = null }
      }
      return state.ctx !== null
    }
    function spawnFollowBurst(state, now, palette) {
      const x = state.w * (0.16 + Math.random() * 0.68)
      const y = state.h * (0.32 + Math.random() * 0.36)
      const count = 14 + Math.floor(Math.random() * 10)
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5
        const speed = 24 + Math.random() * 56
        state.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 14,
          life: 0,
          max: 460 + Math.random() * 460,
          color: palette[Math.floor(Math.random() * palette.length)],
          size: 0.75 + Math.random() * 1.35,
          twinkle: Math.random() * Math.PI * 2,
        })
      }
      if (state.sparks.length > 64) state.sparks.splice(0, state.sparks.length - 64)
      state.nextBurst = now + 240 + Math.random() * 420
    }
    function paintFollowFireworks(now) {
      let alive = 0
      const canvases = document.querySelectorAll('[data-dws-follow-fireworks]')
      for (const canvas of canvases) {
        if (!canvas.isConnected) continue
        const state = followFireworksState(canvas)
        alive += 1
        if (canvas.clientWidth <= 0 || canvas.clientHeight <= 0) {
          state.last = now
          continue
        }
        if (!resizeFollowFireworks(canvas, state)) continue
        const ctx = state.ctx
        const dt = state.last > 0 ? Math.min(64, Math.max(0, now - state.last)) : 16
        state.last = now
        ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0)
        ctx.globalCompositeOperation = 'destination-out'
        ctx.fillStyle = 'rgba(0,0,0,0.22)'
        ctx.fillRect(0, 0, state.w, state.h)
        ctx.globalCompositeOperation = 'lighter'
        if (now >= state.nextBurst) spawnFollowBurst(state, now, followSparkPalette(canvas))
        for (let i = state.sparks.length - 1; i >= 0; i -= 1) {
          const spark = state.sparks[i]
          spark.life += dt
          if (spark.life >= spark.max) {
            state.sparks.splice(i, 1)
            continue
          }
          const t = dt / 1000
          spark.x += spark.vx * t
          spark.y += spark.vy * t
          spark.vy += 64 * t
          spark.vx *= 0.985
          const k = 1 - spark.life / spark.max
          const twinkle = 0.62 + 0.38 * Math.sin(spark.twinkle + spark.life / 68)
          ctx.globalAlpha = Math.max(0, Math.min(1, k * twinkle))
          ctx.fillStyle = spark.color
          ctx.beginPath()
          ctx.arc(spark.x, spark.y, spark.size * (0.6 + k * 0.7), 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'source-over'
      }
      return alive
    }
    function startFollowFireworks() {
      if (followFireworksTimer !== 0) return
      const tick = () => {
        followFireworksTimer = 0
        const now = Date.now()
        let alive = 0
        try { alive = paintFollowFireworks(now) } catch (error) {
          alive = document.querySelectorAll('[data-dws-follow-fireworks]').length
        }
        if (alive > 0 && followFireworksTimer === 0) followFireworksTimer = window.setTimeout(tick, 33)
      }
      followFireworksTimer = window.setTimeout(tick, 60)
    }
    function ensureFollowFireworks(panel) {
      if (panel === null || panel === undefined) {
        stopFollowFireworks()
        return
      }
      if (panel.querySelectorAll('[data-dws-follow-fireworks]').length === 0) {
        stopFollowFireworks()
        return
      }
      startFollowFireworks()
    }
    function syncFollowPanel() {
      const statuses = sessionStatusMap()
      const snapshot = sessionListSnapshot()
      const byId = snapshot !== null ? snapshot.byId : null
      const ready = snapshot !== null && snapshot.phase === 'ready'
      const ids = snapshot !== null && Array.isArray(snapshot.ids) ? snapshot.ids : null
      const archived = archivedSessionSet()
      const selected = selectedSessionId(byId)
      const followed = readFollowedSet()
      const statusReady = statuses !== null && typeof statuses.size === 'number' && statuses.size > 0
      let dirty = false
      if (statuses !== null && ready && byId !== null && ids !== null) {
        for (const [id, status] of statuses) {
          if (followAttentionOf(status) === null) continue
          if (byId[id] === undefined || byId[id] === null) continue
          if (ids.length > 0 && ids.indexOf(id) < 0) continue
          if (archived.has(id)) continue
          const record = byId[id]
          if (record.archived === true || record.origin === 'subagent') continue
          if (!followed.has(id)) {
            followed.set(id, { since: Date.now() })
            dirty = true
          }
        }
      }
      if (ready && byId !== null && ids !== null) {
        for (const id of Array.from(followed.keys())) {
          if (id === selected) continue
          if (archived.has(id)) { followed.delete(id); dirty = true; continue }
          const record = byId[id]
          if (record === undefined || record === null) {
            if (ids.length > 0) { followed.delete(id); dirty = true }
            continue
          }
          if (record.archived === true || record.origin === 'subagent') { followed.delete(id); dirty = true; continue }
          if (statusReady) {
            if (followAttentionOf(statuses.get(id)) === null) { followed.delete(id); dirty = true }
          }
        }
      }
      if (dirty) writeFollowedSet()

      const whereById = new Map()
      for (const item of workspaceItems()) {
        if (item === null || item === undefined) continue
        const title = typeof item.title === 'string' && item.title.trim() !== '' ? item.title.trim() : ''
        if (!Array.isArray(item.sessionIds)) continue
        const workspaceId = typeof item.workspaceId === 'string' ? item.workspaceId : ''
        for (const sid of item.sessionIds) if (!whereById.has(sid)) whereById.set(sid, { title, workspaceId })
      }
      const groups = new Map(FOLLOW_GROUPS.map(kind => [kind, []]))
      let total = 0
      for (const [id, info] of followed) {
        const record = byId !== null && byId !== undefined ? (byId[id] === undefined ? null : byId[id]) : null
        if (record === null && ready) continue
        const status = statuses !== null ? statuses.get(id) : null
        const attention = followAttentionOf(status)
        const active = id === selected
        const kind = attention !== null ? attention.kind : (active ? 'current' : null)
        if (kind === null) continue
        const place = whereById.get(id) || null
        const entryInfo = place !== null && place.workspaceId !== '' ? effectiveEntry(place.workspaceId) : null
        groups.get(kind).push({
          id,
          title: followTitleOf(id, record),
          where: place !== null ? place.title : '',
          color: entryInfo !== null ? entryInfo.color : null,
          textColor: entryInfo !== null ? (entryInfo.textColor || entryInfo.color) : null,
          tag: kind === 'waiting' && attention !== null ? attention.label : '',
          active,
          updated: record !== null && record !== undefined && typeof record.updatedAt === 'number' ? record.updatedAt : 0,
          since: info.since || 0,
        })
        total += 1
      }
      for (const list of groups.values()) {
        list.sort((a, b) => (b.updated - a.updated) || (b.since - a.since) || a.title.localeCompare(b.title))
      }

      const anchor = followAnchor()
      if (anchor === null) {
        for (const stale of document.querySelectorAll('[' + FOLLOW_PANEL_ATTR + ']')) stale.remove()
        stopFollowFireworks()
        return
      }
      const stale = Array.from(document.querySelectorAll('[' + FOLLOW_PANEL_ATTR + ']'))
      let panel = null
      for (const candidate of stale) {
        if (candidate.parentElement === anchor) {
          if (panel === null) panel = candidate
          else candidate.remove()
        } else {
          candidate.remove()
        }
      }
      if (panel === null) {
        panel = document.createElement('div')
        panel.className = 'dws-followPanel'
        panel.setAttribute(FOLLOW_PANEL_ATTR, '1')
        anchor.insertBefore(panel, anchor.firstChild)
      }
      const surface = followSurfaceColor(anchor)
      if (panel.style.getPropertyValue('--dws-follow-bg') !== surface) {
        panel.style.setProperty('--dws-follow-bg', surface)
      }
      const collapsed = followIsCollapsed()
      const paletteOpen = followPaletteOpen
      const signature = JSON.stringify({
        collapsed,
        paletteOpen,
        pendingFollowReset,
        lang: translate('followTitle'),
        total,
        groups: FOLLOW_GROUPS.map(kind => (groups.get(kind) || []).map(e => [e.id, e.title, e.where, e.tag, e.active, e.color, e.textColor])),
      })
      if (panel.getAttribute('data-dws-follow-sig') === signature) {
        ensureFollowFireworks(panel)
        return
      }
      panel.setAttribute('data-dws-follow-sig', signature)
      panel.setAttribute(FOLLOW_PANEL_ATTR, '1')
      panel.setAttribute('role', 'region')
      panel.setAttribute('aria-label', translate('followTitle'))
      panel.setAttribute('data-dws-follow-collapsed', collapsed ? '1' : '0')
      panel.setAttribute('data-dws-follow-palette-open', paletteOpen ? '1' : '0')
      panel.textContent = ''

      const head = document.createElement('button')
      head.type = 'button'
      head.className = 'dws-followHead'
      head.setAttribute('data-dws-follow-toggle', '1')
      head.setAttribute('aria-expanded', collapsed ? 'false' : 'true')
      head.setAttribute('title', collapsed ? translate('followExpand') : translate('followCollapse'))
      head.setAttribute('aria-label', translate('followTitle') + ' (' + String(total) + ')')
      const star = document.createElement('span')
      star.className = 'dws-followStar'
      star.setAttribute('aria-hidden', 'true')
      star.textContent = '★'
      const headTitle = document.createElement('span')
      headTitle.className = 'dws-followHeadTitle'
      headTitle.textContent = translate('followTitle')
      const totalEl = document.createElement('span')
      totalEl.className = 'dws-followTotal'
      totalEl.textContent = String(total)
      const chevron = document.createElement('span')
      chevron.className = 'dws-followChevron'
      chevron.setAttribute('aria-hidden', 'true')
      chevron.textContent = '▾'
      head.appendChild(star)
      head.appendChild(headTitle)
      head.appendChild(totalEl)
      head.appendChild(chevron)
      const headRow = document.createElement('div')
      headRow.className = 'dws-followHeadRow'
      headRow.appendChild(head)
      const colorsBtn = document.createElement('button')
      colorsBtn.type = 'button'
      colorsBtn.className = 'dws-followColorsBtn'
      colorsBtn.setAttribute('data-dws-follow-palette', '1')
      colorsBtn.setAttribute('aria-expanded', paletteOpen ? 'true' : 'false')
      colorsBtn.setAttribute('aria-label', translate('appearance.title'))
      colorsBtn.setAttribute('title', translate('appearance.title'))
      colorsBtn.textContent = '🎨'
      headRow.appendChild(colorsBtn)
      panel.appendChild(headRow)
      if (paletteOpen) {
        const palette = document.createElement('div')
        palette.className = 'dws-followPalette'
        palette.setAttribute('data-dws-follow-palette-panel', '1')
        palette.setAttribute('role', 'group')
        palette.setAttribute('aria-label', translate('appearance.title'))
        for (const kind of FOLLOW_GROUPS) {
          const current = followColorOf(kind)
          const row = document.createElement('div')
          row.className = 'dws-followColorRow'
          row.setAttribute('data-dws-follow-color-row', kind)
          row.style.setProperty('--dws-follow-accent', current)
          const top = document.createElement('div')
          top.className = 'dws-followColorTop'
          const label = document.createElement('span')
          label.className = 'dws-followColorLabel'
          label.textContent = translate(FOLLOW_GROUP_LABEL[kind])
          top.appendChild(label)
          const reset = document.createElement('button')
          reset.type = 'button'
          reset.className = 'dws-followColorReset'
          reset.disabled = readFollowColorOverrides()[kind] === undefined
          reset.setAttribute('data-dws-follow-color-reset', kind)
          reset.textContent = readFollowColorOverrides()[kind] === undefined ? translate('followResetColor') : (pendingFollowReset === kind ? translate('confirm.again') : translate('followResetColor'))
          top.appendChild(reset)
          row.appendChild(top)
          if (pendingFollowReset === kind) {
            const confirm = document.createElement('div')
            confirm.className = 'dws-confirmBar'
            confirm.setAttribute('data-dws-follow-confirm', kind)
            confirm.setAttribute('role', 'alert')
            const confirmText = document.createElement('p')
            confirmText.className = 'dws-confirmText'
            confirmText.textContent = translate('confirm.followReset')
            const confirmActions = document.createElement('div')
            confirmActions.className = 'dws-confirmActions'
            const cancel = document.createElement('button')
            cancel.type = 'button'
            cancel.className = 'dws-btn dws-small'
            cancel.setAttribute('data-dws-follow-reset-cancel', '1')
            cancel.textContent = translate('confirm.cancel')
            const ok = document.createElement('button')
            ok.type = 'button'
            ok.className = 'dws-btn dws-small dws-btnPrimary'
            ok.setAttribute('data-dws-follow-reset-ok', kind)
            ok.textContent = translate('confirm.ok')
            confirmActions.appendChild(cancel)
            confirmActions.appendChild(ok)
            confirm.appendChild(confirmText)
            confirm.appendChild(confirmActions)
            row.appendChild(confirm)
          }
          const swatches = document.createElement('div')
          swatches.className = 'dws-followColorSwatches'
          row.appendChild(swatches)
          for (const preset of FOLLOW_COLOR_PRESETS) {
            const swatch = document.createElement('button')
            swatch.type = 'button'
            swatch.className = 'dws-followSwatch'
            swatch.setAttribute('data-dws-follow-swatch', kind)
            swatch.setAttribute('data-dws-follow-color', preset)
            swatch.setAttribute('aria-label', translate(FOLLOW_GROUP_LABEL[kind]) + ' ' + preset)
            swatch.setAttribute('aria-pressed', preset.toLowerCase() === current.toLowerCase() ? 'true' : 'false')
            swatch.setAttribute('title', preset)
            swatch.style.setProperty('--dws-swatch', preset)
            swatches.appendChild(swatch)
          }
          const input = document.createElement('input')
          input.type = 'color'
          input.className = 'dws-followColorInput'
          input.setAttribute('data-dws-follow-color-input', kind)
          input.setAttribute('aria-label', translate('followCustomColor') + ': ' + translate(FOLLOW_GROUP_LABEL[kind]))
          input.setAttribute('title', translate('followCustomColor'))
          input.value = current
          swatches.appendChild(input)
          palette.appendChild(row)
        }
        panel.appendChild(palette)
      }
      const body = document.createElement('div')
      body.className = 'dws-followBody'
      panel.appendChild(body)
      if (total === 0) {
        const empty = document.createElement('div')
        empty.className = 'dws-followEmpty'
        empty.textContent = translate('followEmpty')
        body.appendChild(empty)
      } else {
        let shown = 0
        for (const kind of FOLLOW_GROUPS) {
          const entries = groups.get(kind)
          if (!entries || entries.length === 0) continue
          if (kind === 'current' && shown > 0) {
            const divider = document.createElement('div')
            divider.className = 'dws-followDivider'
            divider.setAttribute('aria-hidden', 'true')
            body.appendChild(divider)
          }
          const group = document.createElement('div')
          group.className = 'dws-followGroup'
          group.setAttribute('data-dws-follow-group', kind)
          group.style.setProperty('--dws-follow-accent', followColorOf(kind))
          group.setAttribute('role', 'group')
          group.setAttribute('aria-label', translate(FOLLOW_GROUP_LABEL[kind]))
          const groupHead = document.createElement('div')
          groupHead.className = 'dws-followGroupHead'
          const groupIcon = document.createElement('span')
          groupIcon.className = 'dws-followGroupIcon'
          groupIcon.setAttribute('aria-hidden', 'true')
          groupIcon.textContent = kind === 'waiting' ? '⏳' : kind === 'running' ? '◐' : kind === 'unread' ? '✦' : '▸'
          const groupTitle = document.createElement('span')
          groupTitle.className = 'dws-followGroupTitle'
          groupTitle.textContent = translate(FOLLOW_GROUP_LABEL[kind])
          const groupCount = document.createElement('span')
          groupCount.className = 'dws-followGroupCount'
          groupCount.textContent = String(entries.length)
          groupHead.appendChild(groupIcon)
          groupHead.appendChild(groupTitle)
          groupHead.appendChild(groupCount)
          group.appendChild(groupHead)
          for (const entry of entries) {
            const button = document.createElement('button')
            button.type = 'button'
            button.className = 'dws-followItem' + (entry.active ? ' dws-followActive' : '')
            button.setAttribute('data-dws-follow-session', entry.id)
            button.setAttribute('data-dws-follow-kind', kind)
            const fullTitle = entry.where !== '' ? entry.where + ' · ' + entry.title : entry.title
            button.setAttribute('title', translate('runningOpen') + ' · ' + fullTitle + (entry.tag !== '' ? ' · ' + entry.tag : ''))
            button.setAttribute('aria-label', translate('runningOpen') + ': ' + fullTitle + ' (' + translate(FOLLOW_GROUP_LABEL[kind]) + ')')
            if (typeof entry.color === 'string' && entry.color !== '') {
              setVar(button, '--dws-item-bg', followItemBg(entry.color, false))
              setVar(button, '--dws-item-bg-strong', followItemBg(entry.color, true))
              setVar(button, '--dws-item-line', 'rgba(255,255,255,.45)')
            }
            if (kind === 'unread') {
              const fireworks = document.createElement('canvas')
              fireworks.className = 'dws-followFireworks'
              fireworks.setAttribute('data-dws-follow-fireworks', '1')
              fireworks.setAttribute('aria-hidden', 'true')
              button.appendChild(fireworks)
            }
            const dot = document.createElement('span')
            dot.className = 'dws-followItemDot'
            dot.setAttribute('aria-hidden', 'true')
            button.appendChild(dot)
            if (entry.where !== '') {
              const project = document.createElement('span')
              project.className = 'dws-followProject'
              project.textContent = entry.where
              button.appendChild(project)
            }
            const title = document.createElement('span')
            title.className = 'dws-followItemTitle'
            title.textContent = entry.title
            button.appendChild(title)
            if (entry.tag !== '') {
              const tag = document.createElement('span')
              tag.className = 'dws-followTag'
              tag.textContent = entry.tag
              button.appendChild(tag)
            }
            group.appendChild(button)
          }
          body.appendChild(group)
          shown += 1
        }
      }
      applyFollowColors(panel)
      ensureFollowFireworks(panel)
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
          const key = [workspaceId, glyph, title, entry.color, entry.textColor || ''].join('\u0000')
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
          const turnLabel = chip.querySelector('.dws-chipLabel')
          if (turnLabel !== null) {
            if (entry.textColor) turnLabel.style.color = entry.textColor
            else turnLabel.style.removeProperty('color')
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
      const key = [workspaceId, glyph, title, entry.color, entry.textColor || ''].join('\u0000')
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
      const chipLabel = chip.querySelector('.dws-chipLabel')
      if (chipLabel !== null) {
        if (entry.textColor) chipLabel.style.color = entry.textColor
        else chipLabel.style.removeProperty('color')
      }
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
    const switcherExpanded = new Set()
    function switcherItem(workspaceId, active, depth, info) {
      const entry = effectiveEntry(workspaceId)
      const title = info && info.title ? info.title : (titleOfWorkspace(workspaceId) || workspaceId)
      const item = document.createElement('button')
      item.type = 'button'
      item.className = 'dws-switcherItem'
      item.setAttribute('role', 'menuitem')
      item.setAttribute('data-dws-switch-id', workspaceId)
      item.setAttribute('aria-current', active ? 'true' : 'false')
      if (info && info.hasChildren) {
        item.setAttribute('data-dws-switch-has-children', '1')
        item.setAttribute('data-dws-switch-expanded', info.expanded ? 'true' : 'false')
      }
      item.setAttribute('title', active ? translate('switchCurrent') + ' · ' + title : title)
      const glyph = document.createElement('span')
      glyph.className = 'dws-switcherGlyph'
      glyph.setAttribute('aria-hidden', 'true')
      glyph.textContent = entry.icon !== null ? entry.icon : '●'
      const name = document.createElement('span')
      name.className = 'dws-switcherName'
      name.textContent = title
      if (entry.textColor) name.style.color = entry.textColor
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
      wrap.style.setProperty('--dws-depth', String(depth || 0))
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
    function switcherNode(node, activeId, depth) {
      const wrap = document.createElement('div')
      wrap.className = 'dws-switcherNode'
      wrap.setAttribute('data-dws-switch-node', node.id)
      const hasChildren = node.children.length > 0
      const expanded = hasChildren && switcherExpanded.has(node.id)
      const row = switcherItem(node.id, node.id === activeId, depth, {
        title: node.title || titleOfWorkspace(node.id) || node.id,
        hasChildren,
        expanded,
      })
      const item = row.querySelector('[data-dws-switch-id]')
      let toggle
      if (hasChildren) {
        toggle = document.createElement('button')
        toggle.type = 'button'
        toggle.className = 'dws-switcherToggle'
        toggle.setAttribute('data-dws-switch-toggle', node.id)
        toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false')
        toggle.setAttribute('aria-label', translate(expanded ? 'switchCollapse' : 'switchExpand') + ' · ' + node.title)
        toggle.setAttribute('title', translate(expanded ? 'switchCollapse' : 'switchExpand'))
        toggle.textContent = expanded ? '▾' : '▸'
      } else {
        toggle = document.createElement('span')
        toggle.className = 'dws-switcherToggle dws-switcherToggleEmpty'
        toggle.setAttribute('aria-hidden', 'true')
        toggle.textContent = '▸'
      }
      row.insertBefore(toggle, item)
      wrap.appendChild(row)
      if (hasChildren) {
        const kids = document.createElement('div')
        kids.className = 'dws-switcherChildren'
        kids.setAttribute('data-dws-switch-children', node.id)
        if (!expanded) kids.hidden = true
        for (const child of node.children) kids.appendChild(switcherNode(child, activeId, depth + 1))
        wrap.appendChild(kids)
      }
      return wrap
    }
    function toggleSwitcherNode(id, forceOpen) {
      if (switcher === null || typeof id !== 'string' || id === '') return false
      const nodes = Array.prototype.slice.call(switcher.root.querySelectorAll('[data-dws-switch-node]'))
      const wrapper = nodes.find(node => node.getAttribute('data-dws-switch-node') === id)
      if (wrapper === undefined) return false
      const kids = Array.prototype.slice.call(wrapper.children).find(child => child.getAttribute('data-dws-switch-children') === id)
      if (kids === undefined) return false
      const toggle = Array.prototype.slice.call(wrapper.querySelectorAll('[data-dws-switch-toggle]')).find(node => node.getAttribute('data-dws-switch-toggle') === id)
      const item = Array.prototype.slice.call(wrapper.querySelectorAll('[data-dws-switch-id]')).find(node => node.getAttribute('data-dws-switch-id') === id)
      const next = typeof forceOpen === 'boolean' ? forceOpen : kids.hidden
      if (next) switcherExpanded.add(id)
      else switcherExpanded.delete(id)
      kids.hidden = !next
      if (toggle) {
        toggle.textContent = next ? '▾' : '▸'
        toggle.setAttribute('aria-expanded', next ? 'true' : 'false')
        const title = item ? item.getAttribute('title') || id : id
        toggle.setAttribute('aria-label', translate(next ? 'switchCollapse' : 'switchExpand') + ' · ' + title)
        toggle.setAttribute('title', translate(next ? 'switchCollapse' : 'switchExpand'))
      }
      if (item) item.setAttribute('data-dws-switch-expanded', next ? 'true' : 'false')
      return true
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
      const headLabel = document.createElement('span')
      headLabel.textContent = translate('switchMenu')
      head.appendChild(headLabel)
      const sortButton = document.createElement('button')
      sortButton.type = 'button'
      sortButton.className = 'dws-switcherSort'
      sortButton.setAttribute('data-dws-switch-sort', '1')
      sortButton.setAttribute('aria-label', translate('autoSort'))
      sortButton.setAttribute('title', translate('autoSort'))
      sortButton.textContent = '⇅'
      head.appendChild(sortButton)
      root.appendChild(head)
      const list = document.createElement('div')
      list.className = 'dws-switcherList'
      const items = workspaceItems()
      let roots = []
      let map = new Map()
      if (items.length > 0) {
        const tree = relationForestOf(items, relationParents, false)
        roots = tree.roots
        map = tree.map
        let node = map.get(activeId)
        while (node && node.parent) {
          switcherExpanded.add(node.parent)
          node = map.get(node.parent)
        }
      } else {
        const seen = new Set()
        for (const row of workspaceRows()) {
          const workspaceId = rowWorkspaceId(row)
          if (workspaceId === null || seen.has(workspaceId)) continue
          seen.add(workspaceId)
          roots.push({ id: workspaceId, title: titleOfWorkspace(workspaceId) || workspaceId, children: [] })
        }
      }
      for (const node of roots) list.appendChild(switcherNode(node, activeId, 0))
      if (list.childElementCount === 0) {
        /* No sidebar row to read from: keep the old jump instead of an empty list. */
        if (typeof activeId === 'string' && activeId !== '') scheduleReveal(activeId, false)
        return
      }
      const current = Array.prototype.slice.call(list.querySelectorAll('[data-dws-switch-id]'))
        .find(button => button.getAttribute('data-dws-switch-id') === activeId) || null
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

    /* One compact appearance card. Every editable part of the preview is the
     * control: the icon, title and colour chips each expand an inline bubble
     * below the preview, with the parent card still visible. Picking a preset
     * applies immediately and folds the bubble back so the result is visible. */
    function DialogCard({ payload, workspaces }) {
      const entry = effectiveEntry(payload.workspaceId)
      const items = Array.isArray(workspaces) ? workspaces : []
      const found = items.find(item => item !== null && item !== undefined && item.workspaceId === payload.workspaceId) || null
      const path = typeof payload.path === 'string' && payload.path !== '' ? payload.path : (found !== null && typeof found.path === 'string' ? found.path : '')
      const parentId = parentWorkspaceIdOf(payload.workspaceId)
      const parentFound = parentId === null ? null : (items.find(item => item !== null && item !== undefined && item.workspaceId === parentId) || null)
      const parentLabel = parentFound === null ? '' : workspaceItemTitle(parentFound)
      const forest = relationForestOf(items, relationParents, false, relationOrders)
      const currentNode = forest.map.get(payload.workspaceId) || null
      const childCount = currentNode === null ? 0 : currentNode.children.length
      const heroTitle = payload.displayTitle || payload.workspaceId
      const [expanded, setExpanded] = React.useState(null)
      const [colorText, setColorText] = React.useState(entry.color || '#4C8DFF')
      const [textColorText, setTextColorText] = React.useState(entry.textColor || '')
      const [toolMessage, setToolMessage] = React.useState({ kind: '', text: '' })
      const [pendingConfirm, setPendingConfirm] = React.useState(null)
      const [colorError, setColorError] = React.useState(false)
      const [textColorError, setTextColorError] = React.useState(false)
      const [opacity, setOpacity] = React.useState(readWorkspaceOpacity(payload.workspaceId))
      React.useEffect(() => { setColorText(entry.color || '#4C8DFF'); setColorError(false) }, [entry.color])
      React.useEffect(() => { setTextColorText(entry.textColor || ''); setTextColorError(false) }, [entry.textColor])
      React.useEffect(() => {
        setOpacity(readWorkspaceOpacity(payload.workspaceId))
        setExpanded(null)
        setPendingConfirm(null)
        setColorError(false)
        setTextColorError(false)
        setToolMessage({ kind: '', text: '' })
      }, [payload.workspaceId])
      React.useEffect(() => {
        if (pendingConfirm !== 'reset') return undefined
        const cancel = () => setPendingConfirm(null)
        dialogCancelPending = cancel
        return () => { if (dialogCancelPending === cancel) dialogCancelPending = null }
      }, [pendingConfirm])
      const apply = (patch) => {
        updateEntry(payload.workspaceId, patch)
        scheduleSync()
      }
      const rootPayload = { workspaceId: payload.workspaceId, displayTitle: payload.displayTitle, path }
      const togglePanel = (name) => {
        setPendingConfirm(null)
        setToolMessage({ kind: '', text: '' })
        setExpanded(current => current === name ? null : name)
      }
      const applyChoice = (patch) => {
        apply(patch)
        setPendingConfirm(null)
        setExpanded(null)
        setToolMessage({ kind: '', text: '' })
      }
      const changeOpacity = (value) => {
        const next = normalizeWorkspaceOpacity(value)
        setWorkspaceOpacity(payload.workspaceId, next)
        setOpacity(next)
        setExpanded(null)
        setPendingConfirm(null)
      }
      const resetAppearance = () => {
        apply({ icon: null, color: null, textColor: null, inheritBg: null, inheritText: null })
        setWorkspaceOpacity(payload.workspaceId, DEFAULT_WORKSPACE_OPACITY)
        setOpacity(DEFAULT_WORKSPACE_OPACITY)
        setExpanded(null)
        setPendingConfirm(null)
        setToolMessage({ kind: '', text: '' })
      }
      const changeTextColor = (value, inherit) => {
        apply({ textColor: value, inheritText: inherit })
        setPendingConfirm(null)
      }
      const resetConfirm = pendingConfirm === 'reset' ? h('div', {
        className: 'dws-confirmModal',
        'data-dws-reset-backdrop': '1',
        onClick: event => { event.stopPropagation(); setPendingConfirm(null) },
      }, h('div', {
        className: 'dws-confirmDialog',
        role: 'alertdialog',
        'aria-modal': 'true',
        'aria-labelledby': 'dws-reset-confirm-title',
        'aria-describedby': 'dws-reset-confirm-desc',
        'data-dws-reset-confirm': '1',
        onClick: event => event.stopPropagation(),
      },
      h('h3', { className: 'dws-confirmTitle', id: 'dws-reset-confirm-title' }, translate('confirm.resetTitle')),
      h('p', { className: 'dws-confirmDesc', id: 'dws-reset-confirm-desc' }, translate('confirm.reset')),
      h('div', { className: 'dws-confirmDialogActions' },
        h('button', {
          type: 'button',
          className: 'dws-btn',
          autoFocus: true,
          'data-dws-confirm-cancel': 'reset',
          onClick: () => setPendingConfirm(null),
        }, translate('confirm.cancel')),
        h('button', {
          type: 'button',
          className: 'dws-btn dws-btnDanger',
          'data-dws-confirm-ok': 'reset',
          onClick: () => { setPendingConfirm(null); resetAppearance() },
        }, translate('reset')),
      ))) : null
      const openChildren = () => openDialog({
        mode: 'manage',
        workspaceId: payload.workspaceId,
        parentId: payload.workspaceId,
        path,
        displayTitle: payload.displayTitle,
        originDialog: rootPayload,
      })
      const commitColor = (value) => {
        const next = normalizeHex(value)
        if (next === null) return false
        setColorError(false)
        apply({ color: next, inheritBg: null })
        setColorText(next)
        return true
      }
      const commitTextColor = (value) => {
        const trimmed = String(value === null || value === undefined ? '' : value).trim()
        if (trimmed === '') { setTextColorError(false); apply({ textColor: null, inheritText: null }); setTextColorText(''); return true }
        const next = normalizeHex(trimmed)
        if (next === null) return false
        setTextColorError(false)
        apply({ textColor: next, inheritText: null })
        setTextColorText(next)
        return true
      }
      const applyAutoColor = () => {
        const color = autoColorFor(payload.workspaceId)
        apply({ color, textColor: readableTextColor(color), inheritBg: null, inheritText: null })
        setPendingConfirm(null)
        setToolMessage({ kind: 'ok', text: translate('autoColorDone') })
        setExpanded(null)
      }
      const iconCell = (icon) =>
        h('button', {
          type: 'button',
          key: icon,
          className: 'dws-cell',
          'aria-pressed': entry.icon === icon ? 'true' : 'false',
          'aria-label': translate('iconOption') + ' ' + icon,
          onClick: () => applyChoice({ icon: entry.icon === icon ? null : icon }),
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
          onClick: () => { setColorError(false); applyChoice({ color: entry.color === color.value ? null : color.value, inheritBg: null }) },
        })
      const textColorCell = (color) =>
        h('button', {
          type: 'button',
          key: color.id,
          className: 'dws-dot',
          'aria-pressed': entry.textColor === color.value ? 'true' : 'false',
          'aria-label': translate('textColor') + ' ' + translate('color.' + color.id),
          title: translate('color.' + color.id),
          style: { background: color.value, color: color.value },
          onClick: () => { setTextColorError(false); applyChoice({ textColor: entry.textColor === color.value ? null : color.value, inheritText: null }) },
        })
      const textSummary = entry.inheritText && parentId !== null
        ? translate('inherit')
        : (entry.textColor || translate('textColor.default'))
      const cardStyle = entry.color ? { '--dws-accent': entry.color, '--dws-on-accent': luminanceOf(entry.color) > 0.55 ? '#101418' : '#ffffff' } : undefined
      const closeButton = h('button', {
        type: 'button',
        className: 'dws-iconBtn',
        'aria-label': translate('dialog.close'),
        title: translate('dialog.close'),
        onClick: () => {
          if (dialogCancelPending !== null) {
            const cancel = dialogCancelPending
            dialogCancelPending = null
            cancel()
            return
          }
          closeDialog()
        },
      }, '×')

      const panelTitle = expanded === 'icon' ? translate('appearance.editIcon')
        : expanded === 'color' ? translate('appearance.editColor')
          : expanded === 'text' ? translate('appearance.editText') : translate('tools')
      let panelBody = null
      if (expanded === 'icon') {
        panelBody = h('div', { className: 'dws-inlineSection', 'data-dws-inline-section': 'icon' },
          h('div', { className: 'dws-label' }, translate('icon')),
          h('div', { className: 'dws-grid', 'data-dws-icon-grid': '1' }, withCurrentIcon(entry.icon).map(iconCell)),
        )
      } else if (expanded === 'color') {
        panelBody = h('div', { className: 'dws-inlineSection', 'data-dws-inline-section': 'color' },
          h('div', { className: 'dws-label' }, translate('color')),
          h('div', { className: 'dws-cells', 'data-dws-color-grid': 'main' }, COLORS.map(colorCell)),
          h('div', { className: 'dws-customBlock' },
            h('div', { className: 'dws-custom' },
              h('input', {
                type: 'color',
                className: 'dws-colorPicker',
                value: /^#[0-9A-Fa-f]{6}$/.test(entry.color || '') ? entry.color : '#4C8DFF',
                'aria-label': translate('customColor'),
                title: translate('customColor'),
                onChange: event => { commitColor(event.target.value) },
              }),
              h('input', {
                type: 'text',
                className: 'dws-customInput',
                value: colorText,
                placeholder: translate('hexPlaceholder'),
                'aria-label': translate('customColor'),
                'aria-invalid': colorError ? 'true' : 'false',
                spellCheck: false,
                onChange: event => {
                  const value = event.target.value
                  setColorText(value)
                  const next = normalizeHex(value)
                  if (next !== null) { setColorError(false); apply({ color: next, inheritBg: null }) }
                  else setColorError(true)
                },
                onBlur: event => { if (!commitColor(event.target.value)) setColorError(true) },
                onKeyDown: event => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    if (commitColor(event.currentTarget.value)) { event.currentTarget.blur(); setExpanded(null) }
                  }
                },
              }),
            ),
            colorError ? h('p', { className: 'dws-fieldError', role: 'alert', 'data-dws-color-error': '1' }, translate('colorInvalid')) : null,
          ),
        )
      } else if (expanded === 'text') {
        panelBody = h('div', { className: 'dws-inlineSection', 'data-dws-inline-section': 'text' },
          h('div', { className: 'dws-label dws-sectionTitle' },
            h('span', null, translate('textColor')),
            h('button', {
              type: 'button',
              className: 'dws-btn dws-small',
              'aria-pressed': entry.textColor === null && !entry.inheritText ? 'true' : 'false',
              'data-dws-text-default': '1',
              onClick: () => { setTextColorError(false); applyChoice({ textColor: null, inheritText: null }) },
            }, translate('textColor.default')),
          ),
          h('div', { className: 'dws-cells', 'data-dws-color-grid': 'text' }, COLORS.map(textColorCell)),
          h('div', { className: 'dws-customBlock' },
            h('div', { className: 'dws-custom' },
              h('input', {
                type: 'color',
                className: 'dws-colorPicker',
                value: /^#[0-9A-Fa-f]{6}$/.test(entry.textColor || '') ? entry.textColor : readableTextColor(entry.color || '#4C8DFF'),
                'aria-label': translate('customTextColor'),
                title: translate('customTextColor'),
                onChange: event => {
                  const next = normalizeHex(event.target.value)
                  if (next !== null) { changeTextColor(next, null); setTextColorError(false); setTextColorText(next) }
                },
              }),
              h('input', {
                type: 'text',
                className: 'dws-customInput',
                value: textColorText,
                placeholder: translate('hexPlaceholder'),
                'aria-label': translate('customTextColor'),
                'aria-invalid': textColorError ? 'true' : 'false',
                spellCheck: false,
                onChange: event => {
                  const value = event.target.value
                  setTextColorText(value)
                  const trimmed = value.trim()
                  if (trimmed === '') { setTextColorError(false); changeTextColor(null, null); return }
                  const next = normalizeHex(trimmed)
                  if (next !== null) { setTextColorError(false); changeTextColor(next, null) }
                  else setTextColorError(true)
                },
                onBlur: event => { if (!commitTextColor(event.target.value)) setTextColorError(true) },
                onKeyDown: event => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    if (commitTextColor(event.currentTarget.value)) { event.currentTarget.blur(); setExpanded(null) }
                  }
                },
              }),
            ),
            textColorError ? h('p', { className: 'dws-fieldError', role: 'alert', 'data-dws-color-error': '2' }, translate('colorInvalid')) : null,
          ),
          parentId !== null
            ? h('div', { className: 'dws-inheritBlock' },
                h('div', { className: 'dws-label' }, translate('inherit') + (parentLabel !== '' ? ' · ' + parentLabel : '')),
                h('div', { className: 'dws-inherit' },
                  h('button', {
                    type: 'button',
                    className: 'dws-toggle',
                    'aria-pressed': entry.inheritBg ? 'true' : 'false',
                    onClick: () => apply({ inheritBg: entry.inheritBg ? null : true }),
                  }, translate('inheritBg')),
                  h('button', {
                    type: 'button',
                    className: 'dws-toggle',
                    'aria-pressed': entry.inheritText ? 'true' : 'false',
                    onClick: () => { setTextColorError(false); apply({ inheritText: entry.inheritText ? null : true }) },
                  }, translate('inheritText')),
                ),
                h('p', { className: 'dws-hint' }, translate('inheritHint')),
              )
            : null,
        )
      } else if (expanded === 'tools') {
        panelBody = h('div', { className: 'dws-inlineSection', 'data-dws-inline-section': 'tools' },
          h('div', { className: 'dws-tools' },
            h('button', {
              type: 'button',
              className: 'dws-btn dws-small',
              'data-dws-auto-color': '1',
              onClick: applyAutoColor,
            }, translate('autoColor')),
          ),
          h('p', { className: 'dws-hint' }, translate('tools.hint')),
        )
      }
      const inlineBubble = expanded !== null && panelBody !== null ? h('div', {
        className: 'dws-inlineBubble',
        'data-dws-inline-panel': expanded,
        'data-dws-inline-bubble': '1',
        id: 'dws-inline-panel',
        role: 'region',
        'aria-label': panelTitle,
      }, panelBody) : null

      let surface = defaultWorkspaceSurface()
      try {
        surface = workspaceSurfaceColor() || surface
      } catch (error) {
        surface = defaultWorkspaceSurface()
      }
      const previewBg = entry.color ? familyBgOf(entry.color, surface, opacity) : surface
      const previewBorder = entry.color ? familyBorderOf(entry.color, surface, opacity) : 'var(--dsw-alias-border-l2, rgba(128,128,128,.24))'
      const previewStyle = { background: previewBg, borderColor: previewBorder }
      if (entry.textColor) previewStyle.color = entry.textColor

      return h('div', {
        className: 'dws-card dws-dialogCard',
        'data-dws-dialog': 'appearance',
        tabIndex: -1,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': translate('title'),
        style: cardStyle,
        onClick: event => event.stopPropagation(),
      },
      h('div', { className: 'dws-cardHero', 'data-dws-live-preview': '1', style: previewStyle },
        h('div', { className: 'dws-heroTop' },
          h('button', {
            type: 'button',
            className: 'dws-heroIconBtn',
            'data-dws-inline-trigger': 'icon',
            'data-dws-inline-icon': '1',
            'aria-expanded': expanded === 'icon' ? 'true' : 'false',
            'aria-label': translate('appearance.editIcon') + ': ' + (entry.icon || translate('icon.auto')),
            title: translate('appearance.editIcon'),
            onClick: () => togglePanel('icon'),
          }, h(Badge, { entry, size: 34 })),
          h('div', { className: 'dws-identityText dws-heroText' },
            h('h2', { className: 'dws-title dws-heroTitle' },
              h('button', {
                type: 'button',
                className: 'dws-heroTitleBtn',
                'data-dws-inline-trigger': 'text',
                'data-dws-inline-title': '1',
                'aria-expanded': expanded === 'text' ? 'true' : 'false',
                'aria-label': translate('appearance.editText') + ': ' + textSummary,
                title: translate('appearance.editText'),
                onClick: () => togglePanel('text'),
              }, heroTitle),
            ),
            h('p', { className: 'dws-sub' }, translate('dialog.subtitle')),
          ),
          closeButton,
        ),
        h('div', { className: 'dws-heroMeta' },
          h('button', {
            type: 'button',
            className: 'dws-metaChip',
            'data-dws-inline-trigger': 'color',
            'data-dws-inline-color': '1',
            'aria-expanded': expanded === 'color' ? 'true' : 'false',
            title: translate('appearance.editColor') + ': ' + (entry.color || '#4C8DFF'),
            onClick: () => togglePanel('color'),
          },
          h('span', { className: 'dws-metaSwatch', 'aria-hidden': 'true', style: { background: entry.color || '#4C8DFF' } }),
          h('span', null, translate('color') + ' '), h('span', { className: 'dws-metaValue' }, entry.color || '#4C8DFF')),
          h('button', {
            type: 'button',
            className: 'dws-metaChip',
            'data-dws-inline-trigger': 'text',
            'data-dws-inline-text': '1',
            'aria-expanded': expanded === 'text' ? 'true' : 'false',
            title: translate('appearance.editText') + ': ' + textSummary,
            onClick: () => togglePanel('text'),
          }, h('span', { className: 'dws-metaGlyph', 'aria-hidden': 'true' }, 'Aa'), h('span', { className: 'dws-metaValue' }, textSummary)),
          h('button', {
            type: 'button',
            className: 'dws-metaChip',
            'data-dws-inline-trigger': 'tools',
            'data-dws-inline-tools': '1',
            'aria-expanded': expanded === 'tools' ? 'true' : 'false',
            title: translate('tools.hint'),
            onClick: () => togglePanel('tools'),
          }, h('span', { className: 'dws-metaGlyph', 'aria-hidden': 'true' }, '✦'), h('span', null, translate('tools'))),
        ),
      ),
      inlineBubble,
      toolMessage.text !== '' ? h('p', {
        className: 'dws-inlineStatus ' + (toolMessage.kind === 'error' ? 'dws-error' : 'dws-ok'),
        role: toolMessage.kind === 'error' ? 'alert' : 'status',
        'data-dws-inline-status': '1',
      }, toolMessage.text) : null,
      h('section', { className: 'dws-panel dws-entryPanel', 'data-dws-section': 'overview', 'aria-label': translate('appearance.title') },
        h('div', { className: 'dws-opacityRow', 'data-dws-opacity-row': '1' },
          h('div', { className: 'dws-opacityTop' },
            h('span', { className: 'dws-opacityLabel' }, translate('opacity.label')),
            h('span', { className: 'dws-opacityValue', 'data-dws-opacity-value': '1' }, String(opacity) + '%'),
            h('button', {
              type: 'button',
              className: 'dws-followColorReset',
              'data-dws-opacity-reset': '1',
              'aria-label': translate('opacity.reset'),
              title: translate('opacity.reset'),
              disabled: opacity === DEFAULT_WORKSPACE_OPACITY,
              onClick: () => changeOpacity(DEFAULT_WORKSPACE_OPACITY),
            }, translate('reset')),
          ),
          h('input', {
            type: 'range',
            className: 'dws-opacityRange',
            min: 0,
            max: 100,
            step: 5,
            value: opacity,
            'data-dws-opacity-input': '1',
            'aria-label': translate('opacity.label'),
            'aria-valuetext': String(opacity) + '%',
            title: translate('opacity.hint'),
            style: { '--dws-opacity-fill': String(opacity) + '%' },
            onChange: event => changeOpacity(event.target.value),
          }),
          h('span', { className: 'dws-opacityHint' }, translate('opacity.hint')),
        ),
        h('button', {
          type: 'button',
          className: 'dws-entryRow',
          'data-dws-manage-children': '1',
          onClick: () => { setPendingConfirm(null); setExpanded(null); openChildren() },
        },
        h('span', { className: 'dws-entryPreview', 'aria-hidden': 'true' }, h('span', { className: 'dws-entryGlyph' }, '☰')),
        h('span', { className: 'dws-entryText' },
          h('span', { className: 'dws-entryTitle' }, translate('sub.title')),
          h('span', { className: 'dws-entrySummary' }, childCount === 0 ? translate('sub.empty') : String(childCount) + ' ' + translate('sub.count')),
        ),
        h('span', { className: 'dws-entryAction', 'data-dws-entry-action': 'children', 'aria-hidden': 'true' }, '›')),
      ),
      h('p', { className: 'dws-hint' }, translate('hint')),
      h('div', { className: 'dws-foot dws-appearanceFoot' },
        h('button', {
          type: 'button',
          className: 'dws-btn dws-resetLink',
          'data-dws-reset': '1',
          'aria-haspopup': 'dialog',
          'aria-expanded': pendingConfirm === 'reset' ? 'true' : 'false',
          onClick: () => setPendingConfirm('reset'),
        }, translate('resetAppearance')),
        h('button', {
          type: 'button',
          className: 'dws-btn dws-btnPrimary',
          onClick: closeDialog,
        }, translate('done')),
      ),
      resetConfirm)
    }

    /* Manage sub-workspaces under one Project: create a child folder, rename
     * an existing child, or remove one from the list (the folder is kept). */
    function ManagerCard({ payload, workspaces }) {
      const mode = payload.mode === 'create' ? 'create' : 'manage'
      const items = Array.isArray(workspaces) ? workspaces : []
      const parentId = payload.parentId || payload.workspaceId
      const parent = items.find(item => item !== null && item !== undefined && item.workspaceId === parentId) || null
      const parentPath = typeof payload.path === 'string' && payload.path !== '' ? payload.path : (parent !== null && typeof parent.path === 'string' ? parent.path : '')
      const info = childrenOfWorkspace(workspaces, parentId, parentPath)
      const forest = relationForestOf(items, relationParents, false, relationOrders)
      const currentNode = forest.map.get(parentId) || null
      const childNodes = currentNode === null ? [] : currentNode.children
      const parentTitle = payload.displayTitle || (parent !== null && (parent.title || parent.workspaceId)) || payload.workspaceId
      const originDialog = payload.originDialog !== null && typeof payload.originDialog === 'object' ? payload.originDialog : null
      const managerPayload = {
        mode: 'manage',
        workspaceId: payload.workspaceId,
        parentId,
        path: parentPath,
        displayTitle: payload.displayTitle,
        originDialog,
      }
      const [name, setName] = React.useState('')
      const [busy, setBusy] = React.useState(null)
      const [renaming, setRenaming] = React.useState(null)
      const [renameValue, setRenameValue] = React.useState('')
      const [removing, setRemoving] = React.useState(null)
      const [message, setMessage] = React.useState({ kind: '', text: '' })
      const report = (kind, text) => setMessage({ kind, text })
      const openCreate = (targetId, targetPath, targetTitle) => openDialog({
        mode: 'create',
        workspaceId: targetId,
        parentId: targetId,
        path: targetPath,
        displayTitle: targetTitle,
        originDialog: managerPayload,
      })
      const submitCreate = async (event) => {
        if (event) event.preventDefault()
        const value = name.trim()
        const key = childNameKey(value)
        if (key !== null) { report('error', translate(key)); return }
        if (busy !== null) return
        const picker = serviceOf('uiWorkspace')
        const service = serviceOf('workspaces')
        if (picker === null || picker === undefined || typeof picker.createDirectory !== 'function') { report('error', translate('sub.noPicker')); return }
        if (service === null || service === undefined || typeof service.create !== 'function') { report('error', translate('sub.noService')); return }
        if (!info.path) { report('error', translate('sub.noPath')); return }
        if (info.children.some(child => baseNameOf(child.item.path || '').toLowerCase() === value.toLowerCase())) {
          report('error', translate('sub.exists'))
          return
        }
        setBusy('create')
        report('', '')
        try {
          let childPath = await picker.createDirectory(info.path, value)
          if (typeof childPath !== 'string' || childPath === '') childPath = normalizePath(info.path) + '/' + value
          const created = await service.create({ path: childPath })
          if (created !== null && created !== undefined && created.ok === false) throw created.error || new Error(translate('sub.createFailed'))
          setName('')
          report('ok', translate('sub.created') + value)
        } catch (error) {
          report('error', translate('sub.createFailed') + ' ' + errorText(error))
        } finally {
          setBusy(null)
        }
      }
      const submitRename = async (item) => {
        const value = renameValue.trim()
        const key = childNameKey(value)
        if (key !== null) { report('error', translate(key)); return }
        if (busy !== null) return
        const service = serviceOf('workspaces')
        if (service === null || service === undefined || typeof service.rename !== 'function') { report('error', translate('sub.noService')); return }
        setBusy('rename:' + item.workspaceId)
        report('', '')
        try {
          const renamed = await service.rename(item.workspaceId, value)
          if (renamed !== null && renamed !== undefined && renamed.ok === false) throw renamed.error || new Error(translate('sub.failed'))
          setRenaming(null)
          report('ok', translate('sub.renamed'))
        } catch (error) {
          report('error', translate('sub.failed') + ' ' + errorText(error))
        } finally {
          setBusy(null)
        }
      }
      const removeItem = async (item) => {
        if (busy !== null) return
        if (removing !== item.workspaceId) { setRemoving(item.workspaceId); report('', ''); return }
        const service = serviceOf('workspaces')
        if (service === null || service === undefined || typeof service.delete !== 'function') { report('error', translate('sub.noService')); return }
        setBusy('remove:' + item.workspaceId)
        report('', '')
        try {
          const removed = await service.delete(item.workspaceId)
          if (removed !== null && removed !== undefined && removed.ok === false) throw removed.error || new Error(translate('sub.failed'))
          setRemoving(null)
          report('ok', translate('sub.removed'))
        } catch (error) {
          report('error', translate('sub.failed') + ' ' + errorText(error))
        } finally {
          setBusy(null)
        }
      }
      const detachChild = (child) => {
        if (busy !== null) return
        try {
          moveWorkspaceRelation(child.id, null, true)
          setRemoving(null)
          report('ok', translate('sub.detached'))
        } catch (error) {
          report('error', translate('sub.failed') + ' ' + relationErrorText(error))
        }
      }
      const startRename = (item) => {
        setRenaming(item.workspaceId)
        setRenameValue(baseNameOf(item.path || '') || item.title || '')
        report('', '')
      }
      const row = (child) => {
        const item = child.item
        const label = child.title || item.title || baseNameOf(item.path || '') || item.workspaceId
        const isRenaming = renaming === item.workspaceId
        const isRemoving = removing === item.workspaceId
        return h('div', {
          key: item.workspaceId,
          className: 'dws-treeRow',
          'data-dws-child-id': item.workspaceId,
        },
        h('div', { className: 'dws-row' },
          isRenaming
            ? [
                h('input', {
                  key: 'input',
                  className: 'dws-input',
                  value: renameValue,
                  'aria-label': translate('sub.rename'),
                  onChange: event => setRenameValue(event.target.value),
                  onKeyDown: event => {
                    if (event.key === 'Enter') { event.preventDefault(); submitRename(item) }
                    else if (event.key === 'Escape') { setRenaming(null) }
                  },
                }),
                h('button', { key: 'save', type: 'button', className: 'dws-btn dws-small dws-btnPrimary', disabled: busy !== null, onClick: () => submitRename(item) }, translate('sub.save')),
                h('button', { key: 'cancel', type: 'button', className: 'dws-btn dws-small', onClick: () => setRenaming(null) }, translate('sub.cancel')),
              ]
            : [
                h('div', { key: 'main', className: 'dws-rowMain' },
                  h('span', { className: 'dws-rowTitle' }, label),
                  h('span', { className: 'dws-rowPath' }, item.path || ''),
                ),
                h('button', {
                  key: 'create',
                  type: 'button',
                  className: 'dws-btn dws-small',
                  onClick: () => openCreate(item.workspaceId, item.path, label),
                }, translate('sub.create')),
                h('button', { key: 'rename', type: 'button', className: 'dws-btn dws-small', onClick: () => startRename(item) }, translate('sub.rename')),
                h('button', { key: 'detach', type: 'button', className: 'dws-btn dws-small', disabled: busy !== null, onClick: () => detachChild(child) }, translate('sub.removeFromParent')),
                h('button', { key: 'remove', type: 'button', className: 'dws-btn dws-small dws-danger', disabled: busy !== null, onClick: () => removeItem(item) }, isRemoving ? translate('sub.confirmRemove') : translate('sub.remove')),
              ],
        ))
      }
      return h('div', {
        className: 'dws-card',
        'data-dws-dialog': mode,
        tabIndex: -1,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': translate('sub.title'),
        onClick: event => event.stopPropagation(),
      },
      h('div', { className: 'dws-head' },
        h('h2', { className: 'dws-title' }, mode === 'create' ? translate('sub.createTitle') : translate('sub.manageTitle')),
        h('p', { className: 'dws-sub' }, parentTitle),
      ),
      mode === 'manage'
        ? h('div', { className: 'dws-row' },
            h('p', { className: 'dws-hint dws-grow' }, translate('sub.viewHint')),
            h('button', {
              type: 'button',
              className: 'dws-btn dws-small',
              'data-dws-create-child': '1',
              onClick: () => openCreate(parentId, info.path || parentPath, parentTitle),
            }, translate('sub.create')),
          )
        : h('p', { className: 'dws-hint' }, translate('sub.createHint')),
      mode === 'create'
        ? h('form', { className: 'dws-row', onSubmit: submitCreate },
            h('input', {
              className: 'dws-input',
              value: name,
              placeholder: translate('sub.namePlaceholder'),
              'aria-label': translate('sub.namePlaceholder'),
              onChange: event => setName(event.target.value),
            }),
            h('button', { type: 'submit', className: 'dws-btn dws-btnPrimary', disabled: busy !== null }, busy === 'create' ? translate('sub.working') : translate('sub.create')),
          )
        : h('div', { className: 'dws-list', 'data-dws-children': '1' },
            childNodes.length === 0
              ? h('div', { className: 'dws-emptyState' },
                  h('p', { className: 'dws-empty' }, translate('sub.empty')),
                  h('button', {
                    type: 'button',
                    className: 'dws-btn dws-btnPrimary',
                    'data-dws-empty-create': '1',
                    onClick: () => openCreate(parentId, info.path || parentPath, parentTitle),
                  }, translate('sub.create')),
                )
              : childNodes.map(row),
          ),
      message.text !== ''
        ? h('p', { className: message.kind === 'error' ? 'dws-error' : 'dws-ok', role: message.kind === 'error' ? 'alert' : 'status' }, message.text)
        : null,
      h('div', { className: 'dws-foot' },
        originDialog !== null
          ? h('button', { type: 'button', className: 'dws-btn', onClick: () => openDialog(originDialog) }, translate('sub.back'))
          : null,
        h('button', { type: 'button', className: 'dws-btn dws-btnPrimary', onClick: closeDialog }, translate('done')),
      ))
    }

    /* Move an existing workspace under another one in the sidebar hierarchy.
     * This is browser-local metadata only: no folder, DSH record, session or
     * colour entry is touched. Selection paints a preview; confirm persists. */
    function RelationCard({ payload, workspaces }) {
      const sourceId = payload.workspaceId
      const detach = payload.relationAction === 'detach'
      const entry = effectiveEntry(sourceId)
      const info = relationCandidateInfo(workspaces, relationParents, sourceId)
      const forest = relationForestOf(workspaces, relationParents, false)
      const sourceTitle = payload.displayTitle || (info.source !== null ? relationWorkspaceTitle(info.source) : sourceId)
      const currentTrail = relationTrailText(workspaces, relationParents, sourceId) || sourceTitle
      const [targetId, setTargetId] = React.useState(null)
      const [resultTrail, setResultTrail] = React.useState(null)
      const [message, setMessage] = React.useState({ kind: '', text: '' })
      const cardStyle = {
        '--dws-accent': entry.color,
        '--dws-on-accent': luminanceOf(entry.color) > 0.55 ? '#101418' : '#ffffff',
        '--dws-accent-soft': colorToSoft(entry.color),
        '--dws-accent-line': lineOf(entry.color, false),
      }
      const selected = targetId !== null ? forest.map.get(targetId) || null : null
      const newTrail = detach ? sourceTitle : (selected !== null ? (relationTrailText(workspaces, relationParents, selected.id) || selected.title) + ' › ' + sourceTitle : '')
      const confirm = () => {
        if (resultTrail !== null) return
        if (!detach && targetId === null) return
        try {
          const next = moveWorkspaceRelation(sourceId, targetId, detach)
          const trail = relationTrailText(workspaces, next, sourceId) || sourceTitle
          setResultTrail(trail)
          setMessage({ kind: '', text: '' })
        } catch (error) {
          warn(error, detach ? 'detach workspace relation' : 'move workspace relation')
          setMessage({ kind: 'error', text: relationErrorText(error) })
        }
      }
      const pathBlock = info.source !== null && typeof info.source.path === 'string' && info.source.path !== ''
        ? h('div', { className: 'dws-pathRow', 'data-dws-relation-path-unchanged': '1' },
            h('span', { className: 'dws-pathLabel' }, translate('relation.pathUnchanged')),
            h('code', { className: 'dws-pathValue' }, normalizePath(info.source.path)))
        : null
      const previewBox = (key, titleKey) => h('div', { key, className: 'dws-previewBox', 'data-dws-relation-preview': detach ? 'detach' : 'move' },
        h('div', { className: 'dws-label' }, translate(titleKey)),
        h('div', { className: 'dws-pathRow' },
          h('span', { className: 'dws-pathLabel' }, translate('relation.currentHierarchy')),
          h('code', { className: 'dws-pathValue' }, currentTrail)),
        h('div', { className: 'dws-pathRow' },
          h('span', { className: 'dws-pathLabel' }, translate('relation.newHierarchy')),
          h('code', { className: 'dws-pathValue', 'data-dws-relation-new-trail': '1' }, newTrail || '—')),
        !detach && info.descendantCount > 0
          ? h('p', { className: 'dws-nestedCount' }, translate('relation.descendants') + info.descendantCount)
          : null,
        pathBlock,
      )
      const titleText = translate(detach ? 'relation.rootTitle' : 'relation.title')
      return h('div', {
        className: 'dws-card',
        tabIndex: -1,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': titleText,
        'data-dws-relation-dialog': detach ? 'detach' : 'move',
        style: cardStyle,
        onClick: event => event.stopPropagation(),
      },
      h('div', { className: 'dws-head' },
        h('h2', { className: 'dws-title' }, titleText),
        h('p', { className: 'dws-sub' }, sourceTitle),
      ),
      resultTrail !== null
        ? h('div', { className: 'dws-moveSuccess', 'data-dws-relation-success': detach ? 'detach' : 'move', role: 'status', 'aria-live': 'polite' },
            h('div', { className: 'dws-moveSuccessHead' }, h(Badge, { entry, size: 22 }), h('span', null, sourceTitle)),
            h('p', { className: 'dws-ok' }, translate(detach ? 'relation.successRoot' : 'relation.success')),
            h('div', { className: 'dws-pathRow' },
              h('span', { className: 'dws-pathLabel' }, translate('relation.currentHierarchy')),
              h('code', { className: 'dws-pathValue', 'data-dws-relation-result-trail': '1' }, resultTrail)),
            pathBlock,
          )
        : [
            h('p', { key: 'hint', className: 'dws-hint' }, translate(detach ? 'relation.rootHint' : 'relation.hint')),
            detach
              ? previewBox('detach-preview', 'relation.previewTitle')
              : [
                  h('div', { key: 'target-label', className: 'dws-label' }, translate('relation.targetLabel')),
                  info.candidates.length === 0
                    ? h('p', { key: 'empty', className: 'dws-empty', 'data-dws-relation-empty': info.reason || 'none' }, translate(info.reason === 'invalidSource' ? 'relation.invalidSource' : 'relation.noTargets'))
                    : h('div', {
                        key: 'targets',
                        className: 'dws-moveChoices',
                        role: 'radiogroup',
                        'aria-label': translate('relation.targetLabel'),
                      }, info.candidates.map(item => {
                        const candidateEntry = effectiveEntry(item.workspaceId)
                        const checked = targetId === item.workspaceId
                        return h('button', {
                          key: item.workspaceId,
                          type: 'button',
                          role: 'radio',
                          className: 'dws-choice',
                          'aria-checked': checked ? 'true' : 'false',
                          disabled: resultTrail !== null,
                          'data-dws-relation-target': item.workspaceId,
                          onClick: () => { if (targetId !== item.workspaceId) { setTargetId(item.workspaceId); if (message.kind === 'error') setMessage({ kind: '', text: '' }) } },
                        },
                        h(Badge, { entry: candidateEntry, size: 22 }),
                        h('span', { className: 'dws-choiceText' },
                          h('span', { className: 'dws-choiceTitle' }, relationWorkspaceTitle(item)),
                          h('span', { className: 'dws-choicePath' }, normalizePath(item.path || '')),
                        ),
                        h('span', { className: 'dws-choiceRadio', 'aria-hidden': 'true' }, checked ? '●' : '○'))
                      })),
                  selected !== null
                    ? previewBox('move-preview', 'relation.previewTitle')
                    : (info.candidates.length > 0 ? h('p', { key: 'select-hint', className: 'dws-hint', 'data-dws-relation-select-hint': '1' }, translate('relation.selectHint')) : null),
                ],
            message.text !== ''
              ? h('p', { key: 'message', className: message.kind === 'error' ? 'dws-error' : 'dws-ok', role: message.kind === 'error' ? 'alert' : 'status', 'data-dws-relation-message': message.kind }, message.text)
              : null,
          ],
      h('div', { className: 'dws-foot' },
        resultTrail !== null
          ? h('button', { type: 'button', className: 'dws-btn dws-btnPrimary', 'data-dws-relation-done': '1', onClick: closeDialog }, translate('done'))
          : [
              h('button', { key: 'cancel', type: 'button', className: 'dws-btn', onClick: closeDialog }, translate('relation.cancel')),
              h('button', {
                key: 'confirm',
                type: 'button',
                className: 'dws-btn dws-btnPrimary',
                disabled: !detach && targetId === null,
                'data-dws-relation-confirm': detach ? 'detach' : 'move',
                onClick: confirm,
              }, translate(detach ? 'relation.confirmRoot' : 'relation.confirm')),
            ]),
      )
    }

    function Overlay() {
      const [, bump] = React.useState(0)
      React.useEffect(() => {
        const off = subscribe(() => bump(value => value + 1))
        return off
      }, [])
      React.useEffect(() => {
        const service = serviceOf('workspaces')
        const store = service === null || service === undefined ? null : service.list
        if (store === null || store === undefined || typeof store.subscribe !== 'function') return undefined
        return store.subscribe(() => bump(value => value + 1))
      }, [])
      const workspaces = workspaceItems()
      const current = dialog
      const layers = []
      let nested = current
      while (nested !== null && nested !== undefined && layers.length < 8) {
        layers.unshift(nested)
        nested = nested.originDialog !== null && typeof nested.originDialog === 'object' ? nested.originDialog : null
      }
      React.useEffect(() => {
        if (current === null) return undefined
        const card = document.querySelector('.dws-layerTop .dws-card')
        if (card !== null && typeof card.focus === 'function') card.focus()
        const onKey = event => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            if (dialogCancelPending !== null) { const cancel = dialogCancelPending; dialogCancelPending = null; cancel(); return }
            closeDialog()
            return
          }
          if (event.key !== 'Tab') return
          const dialogCard = document.querySelector('.dws-layerTop .dws-card')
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
      const children = layers.map((payload, index) => {
        const top = index === layers.length - 1
        const Card = payload.mode === 'relation' ? RelationCard : (payload.mode === 'create' || payload.mode === 'manage' ? ManagerCard : DialogCard)
        return h('div', {
          key: 'layer-' + index,
          className: 'dws-layer' + (top ? ' dws-layerTop' : ''),
          'data-dws-layer': top ? 'top' : 'origin',
          'aria-hidden': top ? undefined : 'true',
          style: top ? { pointerEvents: 'auto' } : { pointerEvents: 'none' },
          onClick: top ? () => { if (dialogCancelPending !== null) { const cancel = dialogCancelPending; dialogCancelPending = null; cancel(); return } closeDialog() } : undefined,
        }, h(Card, { payload, workspaces }))
      })
      return h('div', { className: 'dws-root' + (layers.length > 1 ? ' dws-stacked' : ''), style: { pointerEvents: 'none' } }, children)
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
      h('span', { className: 'dws-chipLabel', style: entry.textColor ? { color: entry.textColor } : undefined }, title))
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
      return el.closest('.dws-switcher, .dws-root, [data-dws-follow-panel]') !== null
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
        attributeFilter: ['class', 'data-row-key', 'style', 'aria-selected', 'aria-expanded'],
      })
      return observer
    }

    /* ---------------------------------------------------- drag between workspaces */
    let relationDrag = null
    const dropMarkers = new Set()
    function clearDropMarkers() {
      for (const section of dropMarkers) dropAttr(section, 'data-dws-drop')
      dropMarkers.clear()
    }
    function dropSectionOf(target) {
      if (target === null || target === undefined || typeof target.closest !== 'function') return null
      const row = target.closest('[data-row-key]')
      if (row === null) return null
      const workspaceId = rowWorkspaceId(row)
      if (workspaceId === null) return null
      const section = row.closest('div[class*="' + GROUP_CLASS + '"]')
      if (section === null) return null
      const head = groupHead(section)
      if (head === null || head.row !== row) return null
      return { workspaceId, row, section }
    }
    function relationDragIntent(event) {
      if (relationDrag === null) return null
      const hit = dropSectionOf(event.target)
      if (hit === null || hit.workspaceId === relationDrag.sourceId) return null
      const items = workspaceItems()
      const forest = relationForestOf(items, relationParents, false)
      if (relationDescendantIds(forest.effectiveParents, relationDrag.sourceId).has(hit.workspaceId)) return null
      const rect = hit.row.getBoundingClientRect()
      const height = rect.height > 0 ? rect.height : 1
      const ratio = (event.clientY - rect.top) / height
      // Top edge = sibling above, bottom edge = sibling below, middle = child.
      const zone = ratio < 0.25 ? 'before' : (ratio > 0.75 ? 'after' : 'into')
      const plan = relationDragPlan(items, relationParents, relationOrders, relationDrag.sourceId, hit.workspaceId, zone)
      if (!plan.ok) return null
      return { hit, zone, plan }
    }
    function onRelationDragStart(event) {
      relationDrag = null
      clearDropMarkers()
      if (typeof event.target.closest === 'function' && event.target.closest('[data-dws-ws-toggle]') !== null) {
        event.preventDefault()
        return
      }
      const hit = dropSectionOf(event.target)
      if (hit === null) return
      relationDrag = { sourceId: hit.workspaceId }
    }
    function onRelationDragOver(event) {
      if (relationDrag === null) return
      // One of our workspace rows is being dragged: this plugin decides the
      // drop, the native same-parent reorder must not also act on it.
      event.stopPropagation()
      const intent = relationDragIntent(event)
      clearDropMarkers()
      if (intent === null) {
        if (event.dataTransfer) {
          try { event.dataTransfer.dropEffect = 'none' } catch (error) { /* readonly */ }
        }
        return
      }
      event.preventDefault()
      if (event.dataTransfer) {
        try { event.dataTransfer.dropEffect = 'move' } catch (error) { /* readonly */ }
      }
      setAttr(intent.hit.section, 'data-dws-drop', intent.zone)
      dropMarkers.add(intent.hit.section)
    }
    function onRelationDrop(event) {
      if (relationDrag === null) return
      event.stopPropagation()
      const intent = relationDragIntent(event)
      clearDropMarkers()
      relationDrag = null
      if (intent === null) return
      event.preventDefault()
      try {
        persistRelationDrag(intent.plan.parents, intent.plan.orders)
      } catch (error) {
        warn(error, 'drag workspace')
      }
    }
    function onRelationDragEnd() {
      relationDrag = null
      clearDropMarkers()
    }

    function teardownDom() {
      closeSwitcher(false)
      stopFollowFireworks()
      relationDrag = null
      clearDropMarkers()
      if (syncFrame !== 0) {
        window.cancelAnimationFrame(syncFrame)
        syncFrame = 0
      }
      for (const row of workspaceRows()) {
        dropAttr(row, 'data-dws-row')
        dropAttr(row, 'data-dws-active')
        dropAttr(row, 'data-dws-auto')
        dropAttr(row, 'data-dws-text')
        row.style.removeProperty('--dws-title')
        row.style.removeProperty('--dws-accent')
        row.style.removeProperty('--dws-accent-soft')
        const folder = folderSpan(row)
        if (folder !== null) {
          dropAttr(folder, 'data-dws-glyph')
          dropAttr(folder, 'data-dws-ring')
        }
      }
      const teardownSections = groupSections()
      resetRelationHiddenStates(teardownSections)
      for (const section of teardownSections) {
        dropAttr(section, 'data-dws-group')
        dropAttr(section, 'data-dws-group-active')
        section.style.removeProperty('--dws-group-tint')
        section.style.removeProperty('--dws-group-line')
        section.style.removeProperty('--dws-group-select')
        section.style.removeProperty('--dws-group-active-bg')
        clearRelationProjection(section)
      }
      removeRelationToggles()
      for (const node of document.querySelectorAll('[data-dws-rel-list], [data-dws-rel-flatten]')) {
        dropAttr(node, 'data-dws-rel-list')
        dropAttr(node, 'data-dws-rel-flatten')
      }
      for (const item of document.querySelectorAll('[data-dws-menu-item]')) unpaint(item, 'data-dws-menu-item')
      for (const item of document.querySelectorAll('[data-dws-menu-id]')) dropAttr(item, 'data-dws-menu-id')
      for (const button of document.querySelectorAll('[data-dws-pick]')) unpaint(button, 'data-dws-pick')
      for (const button of document.querySelectorAll('[data-dws-pick-title]')) dropAttr(button, 'data-dws-pick-title')
      for (const chip of document.querySelectorAll('[data-dws-turn-chip]')) chip.remove()
      for (const chip of document.querySelectorAll('[data-dws-input-chip]')) chip.remove()
      for (const panel of document.querySelectorAll('[data-dws-running-panel]')) panel.remove()
      for (const panel of document.querySelectorAll('[data-dws-follow-panel]')) panel.remove()
      for (const panel of document.querySelectorAll('[data-dws-follow-panel]')) panel.remove()
      followedSet = null
      followCollapsedValue = null
      workspaceOpacityMap = null
      followColorOverrides = null
      followPaletteOpen = false
      pendingFollowReset = null
    }

    const en = {
      title: 'Workspace settings',
      menu: 'Workspace settings',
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
      hint: 'Changes save automatically on this machine and only apply to this workspace.',
      'dialog.subtitle': 'Tap the icon, title or colour chips to edit — a choice folds straight back into this card.',
      'appearance.iconColor': 'Icon and colour',
      'appearance.editIcon': 'Change icon',
      'appearance.editColor': 'Change workspace colour',
      'appearance.editText': 'Change title text colour',
      'appearance.edit': 'Edit',
      'appearance.open': 'Open',
      'appearance.manage': 'Manage',
      'appearance.more': 'More appearance',
      resetAppearance: 'Reset appearance…',
      'preview.label': 'Sidebar preview',
      colorInvalid: 'Enter a 6-digit hex color such as #F76707',
      'confirm.resetTitle': 'Reset appearance?',
      'dialog.close': 'Close',
      'icon.auto': 'Automatic',
      textColor: 'Title text color',
      'textColor.default': 'Default',
      customColor: 'Custom color',
      customTextColor: 'Custom title text color',
      hexPlaceholder: '#RRGGBB',
      inherit: 'Follow parent project',
      inheritBg: 'Background from parent',
      inheritText: 'Text color from parent',
      inheritHint: 'When enabled, this sub-workspace follows the parent workspace colors. Turning it off restores this project own colors.',
      runningTitle: 'Running now',
      runningNow: 'Running',
      runningWaiting: 'Waiting',
      runningApproval: 'Needs approval',
      runningPlanReview: 'Plan review',
      runningQuestion: 'Needs answer',
      runningUntitled: 'Untitled conversation',
      runningOpen: 'Open conversation',
      followTitle: 'Followed conversations',
      followWaiting: 'Waiting for your reply',
      followRunning: 'Running',
      followUnread: 'Completed · unread',
      followCurrent: 'Current conversation',
      followEmpty: 'No conversations need your attention.',
      followCollapse: 'Collapse followed conversations',
      followExpand: 'Expand followed conversations',
      followColors: 'Group colours',
      followCustomColor: 'Custom colour',
      followResetColor: 'Reset to default',
      'appearance.title': 'Appearance',
      'opacity.label': 'Workspace opacity',
      'opacity.hint': '0% transparent · 100% opaque. Applies to this workspace only.',
      'opacity.reset': 'Reset this workspace opacity to 100%',
      tools: 'Auto colour',
      'tools.summary': 'Pick a matching colour for this workspace',
      'tools.hint': 'Only changes this workspace. Click once to apply and see it in the preview immediately.',
      'confirm.ok': 'Confirm',
      'confirm.cancel': 'Cancel',
      'confirm.again': 'Click again to confirm',
      'confirm.reset': 'This restores the icon, colour, title text colour and opacity of this workspace only.',
      'confirm.opacity': 'Reset this workspace opacity to 100%?',
      'confirm.textDefault': 'Restore the default title text colour for this workspace?',
      'confirm.autoColor': 'Apply an automatic colour to this workspace only?',
      'confirm.followReset': 'Reset this followed-conversation group colour to default?',
      autoColor: 'Auto color this project',
      autoColorAll: 'Auto color all projects',
      autoColorDone: 'Applied an automatic color.',
      autoColorAllDone: 'Applied automatic colors to all projects.',
      autoSort: 'Auto sort workspaces',
      autoSorting: 'Sorting…',
      autoSortDone: 'Workspaces sorted.',
      autoSortFailed: 'Could not sort workspaces.',
      switchExpand: 'Show sub-workspaces',
      switchCollapse: 'Hide sub-workspaces',
      'sub.title': 'Sub-workspaces',
      'sub.create': 'New sub-workspace',
      'sub.manage': 'Manage sub-workspaces',
      'sub.createTitle': 'New sub-workspace',
      'sub.manageTitle': 'Manage sub-workspaces',
      'sub.viewHint': 'Lists the workspaces directly under this one in the sidebar, including folders nested by path and workspaces attached as children. Removing a child only changes the sidebar hierarchy.',
      'sub.count': 'sub-workspaces',
      'sub.removeFromParent': 'Remove from hierarchy',
      'sub.detached': 'Removed from the parent hierarchy. Folders and workspaces were kept.',
      'sub.back': 'Back',
      'sub.createHint': 'Creates a folder inside this workspace and adds it as a sub-workspace. You can create more sub-workspaces inside it.',
      'sub.namePlaceholder': 'Folder name',
      'sub.working': 'Working…',
      'sub.noPath': 'This workspace has no local path, so sub-workspaces cannot be managed here.',
      'sub.noPicker': 'This client cannot create folders.',
      'sub.noService': 'Workspace service unavailable.',
      'sub.createFailed': 'Could not create the folder.',
      'sub.failed': 'Operation failed.',
      'sub.created': 'Created ',
      'sub.exists': 'A sub-workspace with this name already exists.',
      'sub.nameRequired': 'Enter a folder name.',
      'sub.nameInvalid': 'Enter a valid folder name.',
      'sub.nameChars': 'A name cannot contain \\ / : * ? " < > |',
      'sub.nameTrailing': 'A name cannot end with a space or a dot.',
      'sub.empty': 'No sub-workspaces yet.',
      'sub.rename': 'Rename',
      'sub.save': 'Save',
      'sub.cancel': 'Cancel',
      'sub.remove': 'Remove',
      'sub.removeConfirm': 'Remove this workspace from the list? The folder is kept.',
      'sub.confirmRemove': 'Confirm remove',
      'sub.removed': 'Removed.',
      'sub.renamed': 'Renamed.',
      'relation.menu': 'Move to another workspace…',
      'relation.rootMenu': 'Move back to top level',
      'relation.title': 'Move to another workspace',
      'relation.rootTitle': 'Move back to top level',
      'relation.defaultWorkspace': 'Default workspace',
      'relation.hint': 'Only adjusts this workspace\'s parent-child position in the sidebar hierarchy. Your folders, DSH workspace records, session ownership and colours are not changed.',
      'relation.rootHint': 'Only moves this workspace back to the top level of the sidebar hierarchy. Its folder, DSH workspace record, sessions and colours are not changed.',
      'relation.targetLabel': 'New parent workspace',
      'relation.selectHint': 'Select a parent workspace to preview the new hierarchy.',
      'relation.noTargets': 'There is no other valid parent workspace available.',
      'relation.invalidSource': 'This workspace is no longer in the list. Refresh and try again.',
      'relation.previewTitle': 'Hierarchy preview',
      'relation.currentHierarchy': 'Current hierarchy',
      'relation.newHierarchy': 'New hierarchy',
      'relation.pathUnchanged': 'Folder path (unchanged)',
      'relation.descendants': 'Sub-workspaces that follow in the hierarchy: ',
      'relation.confirm': 'Confirm move',
      'relation.confirmRoot': 'Move back to top level',
      'relation.cancel': 'Cancel',
      'relation.success': 'Hierarchy saved. Only the sidebar parent-child relation changed; the folder, DSH workspace path, sessions and colours stayed put.',
      'relation.successRoot': 'Moved back to top level. Only the hierarchy relation changed; the folder, DSH workspace path, sessions and colours stayed put.',
      'relation.err.self': 'A workspace cannot be moved under itself.',
      'relation.err.descendant': 'A workspace cannot be moved under its own sub-workspace, because that would create a loop.',
      'relation.err.sameParent': 'This workspace is already under the selected parent.',
      'relation.err.sourceMissing': 'This workspace no longer exists. Refresh and try again.',
      'relation.err.targetMissing': 'The selected parent workspace no longer exists. Refresh and try again.',
      'relation.err.notChild': 'This workspace is already at the top level.',
      'relation.err.storage': 'Could not save the hierarchy on this machine. Nothing was changed; check browser storage and try again.',
      'relation.err.unknown': 'Could not save the hierarchy:',
      'relation.collapse': 'Collapse sub-workspaces',
      'relation.expand': 'Expand sub-workspaces',
      'color.blue': 'Blue',
      'color.sky': 'Sky',
      'color.cyan': 'Cyan',
      'color.teal': 'Teal',
      'color.mint': 'Mint',
      'color.green': 'Green',
      'color.forest': 'Forest',
      'color.lime': 'Lime',
      'color.olive': 'Olive',
      'color.yellow': 'Yellow',
      'color.amber': 'Amber',
      'color.gold': 'Gold',
      'color.orange': 'Orange',
      'color.peach': 'Peach',
      'color.coral': 'Coral',
      'color.red': 'Red',
      'color.crimson': 'Crimson',
      'color.rose': 'Rose',
      'color.pink': 'Pink',
      'color.magenta': 'Magenta',
      'color.grape': 'Grape',
      'color.plum': 'Plum',
      'color.violet': 'Violet',
      'color.indigo': 'Indigo',
      'color.navy': 'Navy',
      'color.steel': 'Steel',
      'color.brown': 'Brown',
      'color.sand': 'Sand',
      'color.slate': 'Slate',
      'color.charcoal': 'Charcoal',
    }
    const zh = {
      title: '工作区设置',
      menu: '工作区设置',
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
      hint: '改动会自动保存在本机，并且只对当前工作区生效。',
      'dialog.subtitle': '点图标、标题或颜色即可修改，选完自动回到这张卡片。',
      'appearance.iconColor': '图标与颜色',
      'appearance.editIcon': '修改图标',
      'appearance.editColor': '修改工作区颜色',
      'appearance.editText': '修改标题文字颜色',
      'appearance.edit': '编辑',
      'appearance.open': '打开',
      'appearance.manage': '管理',
      'appearance.more': '更多外观',
      resetAppearance: '恢复默认外观…',
      'preview.label': '侧栏效果预览',
      colorInvalid: '请输入 6 位十六进制颜色，如 #F76707',
      'confirm.resetTitle': '恢复默认外观？',
      'dialog.close': '关闭',
      'icon.auto': '自动',
      textColor: '标题文字颜色',
      'textColor.default': '默认',
      customColor: '自定义颜色',
      customTextColor: '自定义标题文字颜色',
      hexPlaceholder: '#RRGGBB',
      inherit: '跟随父工作区',
      inheritBg: '背景色继承父工作区',
      inheritText: '文字色继承父工作区',
      inheritHint: '开启后会使用父工作区的颜色；关闭则恢复这个子工作区自己的颜色。',
      runningTitle: '正在运行',
      runningNow: '运行中',
      runningWaiting: '等待回复',
      runningApproval: '等待确认',
      runningPlanReview: '等待审查',
      runningQuestion: '等待回答',
      runningUntitled: '未命名会话',
      runningOpen: '打开会话',
      followTitle: '关注会话',
      followWaiting: '等待我回复',
      followRunning: '正在执行',
      followUnread: '已完成未读',
      followCurrent: '当前会话',
      followEmpty: '暂无需要关注的会话',
      followCollapse: '收起关注会话',
      followExpand: '展开关注会话',
      followColors: '分组颜色',
      followCustomColor: '自定义颜色',
      followResetColor: '恢复默认',
      'appearance.title': '外观设置',
      'opacity.label': '工作区不透明度',
      'opacity.hint': '0% 透明 · 100% 不透明。只作用于当前工作区。',
      'opacity.reset': '恢复当前工作区透明度（100%）',
      tools: '自动配色',
      'tools.summary': '为当前工作区自动选色',
      'tools.hint': '只改动当前工作区，点一下立即应用并显示在预览里。',
      'confirm.ok': '确认',
      'confirm.cancel': '取消',
      'confirm.again': '再点一次确认',
      'confirm.reset': '只会恢复当前工作区的图标、配色和透明度。',
      'confirm.opacity': '把当前工作区的透明度恢复为 100%？',
      'confirm.textDefault': '把当前工作区的标题文字颜色恢复默认？',
      'confirm.autoColor': '只自动调整当前工作区的配色？',
      'confirm.followReset': '把这组关注会话的颜色恢复默认？',
      autoColor: '自动调整当前配色',
      autoColorAll: '一键设置全部配色',
      autoColorDone: '已按工作区自动配色。',
      autoColorAllDone: '已为全部工作区自动配色。',
      autoSort: '一键自动排序',
      autoSorting: '排序中…',
      autoSortDone: '工作区已自动排序。',
      autoSortFailed: '自动排序失败。',
      switchExpand: '展开子工作区',
      switchCollapse: '收起子工作区',
      'sub.title': '子工作区',
      'sub.create': '新建子工作区',
      'sub.manage': '管理子工作区',
      'sub.createTitle': '新建子工作区',
      'sub.manageTitle': '管理子工作区',
      'sub.viewHint': '这里列出侧栏中直接挂在这个工作区下面的子工作区，包括按文件夹路径嵌套的和手动拖进来的。移出只调整侧栏层级，不会移动或删除文件夹。',
      'sub.count': '个子工作区',
      'sub.removeFromParent': '移出子工作区',
      'sub.detached': '已移出：只解除了侧栏父子关系，文件夹和工作区都保留。',
      'sub.back': '返回',
      'sub.createHint': '会在当前工作区内新建一个文件夹，并作为它的子工作区加入列表；之后还可以继续在子工作区里新建子工作区。',
      'sub.namePlaceholder': '文件夹名',
      'sub.working': '处理中…',
      'sub.noPath': '这个工作区没有本地路径，无法在这里管理子工作区。',
      'sub.noPicker': '当前客户端不支持创建文件夹。',
      'sub.noService': '工作区服务不可用。',
      'sub.createFailed': '创建文件夹失败。',
      'sub.failed': '操作失败。',
      'sub.created': '已创建 ',
      'sub.exists': '已经有同名的子工作区。',
      'sub.nameRequired': '请输入文件夹名。',
      'sub.nameInvalid': '请输入有效的文件夹名。',
      'sub.nameChars': '名称不能包含 \\ / : * ? " < > |',
      'sub.nameTrailing': '名称不能以空格或点结尾。',
      'sub.empty': '还没有子工作区。',
      'sub.rename': '重命名',
      'sub.save': '保存',
      'sub.cancel': '取消',
      'sub.remove': '移除',
      'sub.removeConfirm': '从列表移除这个工作区？文件夹会被保留。',
      'sub.confirmRemove': '确认移除',
      'sub.removed': '已移除。',
      'sub.renamed': '已重命名。',
      'relation.menu': '移动到其他工作区…',
      'relation.rootMenu': '移回顶层',
      'relation.title': '移动到其他工作区',
      'relation.rootTitle': '移回顶层',
      'relation.defaultWorkspace': '默认工作区',
      'relation.hint': '只调整这个工作区在侧栏里的父子层级关系。不会移动、重命名或删除磁盘上的文件夹，也不改变 DSH 工作区路径、会话归属或配色。',
      'relation.rootHint': '只把这个工作区放回侧栏顶层。不会改动磁盘文件夹、DSH 工作区记录、会话或配色。',
      'relation.targetLabel': '新的父工作区',
      'relation.selectHint': '先选择一个父工作区，预览新的层级关系。',
      'relation.noTargets': '没有其他可作为父工作区的工作区。',
      'relation.invalidSource': '这个工作区已不在列表中，请刷新后重试。',
      'relation.previewTitle': '层级预览',
      'relation.currentHierarchy': '当前层级',
      'relation.newHierarchy': '调整后的层级',
      'relation.pathUnchanged': '文件夹路径（保持不变）',
      'relation.descendants': '会随它一起改变层级的子工作区：',
      'relation.confirm': '确认移动',
      'relation.confirmRoot': '确认移回顶层',
      'relation.cancel': '取消',
      'relation.success': '层级已保存。只改了侧栏里的父子关系，文件夹、DSH 工作区路径、会话归属和配色都没有改动。',
      'relation.successRoot': '已移回顶层。只改了层级关系，文件夹、DSH 工作区路径、会话归属和配色都没有改动。',
      'relation.err.self': '不能把工作区移动到它自己下面。',
      'relation.err.descendant': '不能把工作区移动到自己的子工作区下面，那会形成循环。',
      'relation.err.sameParent': '这个工作区已经在所选父工作区下面了。',
      'relation.err.sourceMissing': '这个工作区已不存在，请刷新后重试。',
      'relation.err.targetMissing': '所选父工作区已不存在，请刷新后重试。',
      'relation.err.notChild': '这个工作区已经在顶层。',
      'relation.err.storage': '无法把层级保存到本机。没有做任何改动，请检查浏览器存储后重试。',
      'relation.err.unknown': '保存层级失败：',
      'relation.collapse': '收起子工作区',
      'relation.expand': '展开子工作区',
      'color.blue': '蓝',
      'color.sky': '天蓝',
      'color.cyan': '青',
      'color.teal': '蓝绿',
      'color.mint': '薄荷绿',
      'color.green': '绿',
      'color.forest': '森林绿',
      'color.lime': '黄绿',
      'color.olive': '橄榄绿',
      'color.yellow': '黄',
      'color.amber': '琥珀',
      'color.gold': '金',
      'color.orange': '橙',
      'color.peach': '桃橙',
      'color.coral': '珊瑚红',
      'color.red': '红',
      'color.crimson': '深红',
      'color.rose': '玫瑰粉',
      'color.pink': '粉',
      'color.magenta': '洋红',
      'color.grape': '葡萄紫',
      'color.plum': '梅子紫',
      'color.violet': '紫罗兰',
      'color.indigo': '靛蓝',
      'color.navy': '海军蓝',
      'color.steel': '钢蓝',
      'color.brown': '棕',
      'color.sand': '沙色',
      'color.slate': '灰',
      'color.charcoal': '炭灰',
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
    const extraStrings = {
      inherit: en.inherit,
      inheritBg: en.inheritBg,
      inheritText: en.inheritText,
      inheritHint: en.inheritHint,
      runningTitle: en.runningTitle,
      runningNow: en.runningNow,
      runningWaiting: en.runningWaiting,
      runningApproval: en.runningApproval,
      runningPlanReview: en.runningPlanReview,
      runningQuestion: en.runningQuestion,
      runningUntitled: en.runningUntitled,
      runningOpen: en.runningOpen,
      followTitle: en.followTitle,
      followWaiting: en.followWaiting,
      followRunning: en.followRunning,
      followUnread: en.followUnread,
      followCurrent: en.followCurrent,
      followEmpty: en.followEmpty,
      followCollapse: en.followCollapse,
      followExpand: en.followExpand,
      followColors: en.followColors,
      followCustomColor: en.followCustomColor,
      followResetColor: en.followResetColor,
      'appearance.title': en['appearance.title'],
      'opacity.label': en['opacity.label'],
      'opacity.hint': en['opacity.hint'],
      'opacity.reset': en['opacity.reset'],
      'confirm.ok': en['confirm.ok'],
      'confirm.cancel': en['confirm.cancel'],
      'confirm.again': en['confirm.again'],
      'confirm.reset': en['confirm.reset'],
      'confirm.opacity': en['confirm.opacity'],
      'confirm.textDefault': en['confirm.textDefault'],
      'confirm.autoColor': en['confirm.autoColor'],
      'confirm.followReset': en['confirm.followReset'],
      'dialog.subtitle': en['dialog.subtitle'],
      'appearance.iconColor': en['appearance.iconColor'],
      'appearance.editIcon': en['appearance.editIcon'],
      'appearance.editColor': en['appearance.editColor'],
      'appearance.editText': en['appearance.editText'],
      'appearance.edit': en['appearance.edit'],
      'appearance.open': en['appearance.open'],
      'appearance.manage': en['appearance.manage'],
      'appearance.more': en['appearance.more'],
      resetAppearance: en.resetAppearance,
      'preview.label': en['preview.label'],
      colorInvalid: en.colorInvalid,
      'confirm.resetTitle': en['confirm.resetTitle'],
      'dialog.close': en['dialog.close'],
      'icon.auto': en['icon.auto'],
      tools: en.tools,
      'tools.summary': en['tools.summary'],
      'tools.hint': en['tools.hint'],
      'sub.count': en['sub.count'],
      'sub.removeFromParent': en['sub.removeFromParent'],
      'sub.detached': en['sub.detached'],
      'sub.back': en['sub.back'],
      'sub.viewHint': en['sub.viewHint'],
    }
    /* Keep the existing non-Chinese catalogues readable by falling back to the
     * English relation dialog strings; en and zh above carry their own translations. */
    for (const key of Object.keys(en)) {
      if (key.startsWith('relation.')) extraStrings[key] = en[key]
    }

    function warn(error, label) {
      if (typeof console !== 'undefined') console.warn('[workspace-decor] ' + label, error)
    }
    function safe(label, fn) {
      try { return fn() } catch (error) { warn(error, label) }
    }

    function apply(ctx) {
      runtime = { ctx }
      const locale = ctx.locale
      const t = locale && typeof locale.bind === 'function'
        ? locale.bind(NS)
        : function (key) { return key }
      translate = t
      ctx.effect(() => (locale ? locale.register(NS, {
        en,
        zh,
        ja: { ...ja, ...colorNames, ...extraStrings },
        es: { ...es, ...colorNames, ...extraStrings },
        fr: { ...fr, ...colorNames, ...extraStrings },
        de: { ...de, ...colorNames, ...extraStrings },
        ru: { ...ru, ...colorNames, ...extraStrings },
        pt: { ...pt, ...colorNames, ...extraStrings },
      }) : null), 'workspace-decor: strings')
      ctx.effect(() => {
        const style = installStyle('dsh-workspace-decor/decor.css')
        const observer = attachObserver()
        const onClick = (event) => {
          if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          if (typeof event.target.closest === 'function') {
            const wsToggle = event.target.closest('[data-dws-ws-toggle]')
            if (wsToggle !== null) {
              event.preventDefault()
              event.stopPropagation()
              toggleRelationCollapsed(wsToggle.getAttribute('data-dws-ws-toggle'))
              return
            }
            const paletteToggle = event.target.closest('[data-dws-follow-palette]')
            if (paletteToggle !== null) {
              event.preventDefault()
              event.stopPropagation()
              followPaletteOpen = !followPaletteOpen
              pendingFollowReset = null
              if (followPaletteOpen && followIsCollapsed()) {
                followCollapsedValue = false
                try { window.localStorage.setItem(FOLLOW_COLLAPSED_KEY, '0') } catch (error) { /* storage unavailable */ }
              }
              scheduleSync()
              return
            }
            const followSwatch = event.target.closest('[data-dws-follow-swatch]')
            if (followSwatch !== null) {
              event.preventDefault()
              event.stopPropagation()
              setFollowColor(followSwatch.getAttribute('data-dws-follow-swatch'), followSwatch.getAttribute('data-dws-follow-color'))
              return
            }
            const followReset = event.target.closest('[data-dws-follow-color-reset]')
            if (followReset !== null) {
              event.preventDefault()
              event.stopPropagation()
              const kind = followReset.getAttribute('data-dws-follow-color-reset')
              if (pendingFollowReset === kind) {
                pendingFollowReset = null
                resetFollowColor(kind)
                scheduleSync()
              } else {
                pendingFollowReset = kind
                scheduleSync()
              }
              return
            }
            if (event.target.closest('[data-dws-follow-reset-cancel]') !== null) {
              event.preventDefault()
              event.stopPropagation()
              pendingFollowReset = null
              scheduleSync()
              return
            }
            const followResetOk = event.target.closest('[data-dws-follow-reset-ok]')
            if (followResetOk !== null) {
              event.preventDefault()
              event.stopPropagation()
              const kind = followResetOk.getAttribute('data-dws-follow-reset-ok')
              pendingFollowReset = null
              resetFollowColor(kind)
              scheduleSync()
              return
            }
            const followToggle = event.target.closest('[data-dws-follow-toggle]')
            if (followToggle !== null) {
              event.preventDefault()
              event.stopPropagation()
              followCollapsedValue = !followIsCollapsed()
              try { window.localStorage.setItem(FOLLOW_COLLAPSED_KEY, followCollapsedValue ? '1' : '0') } catch (error) { /* storage unavailable */ }
              scheduleSync()
              return
            }
            const followItem = event.target.closest('[data-dws-follow-session]')
            if (followItem !== null) {
              event.preventDefault()
              event.stopPropagation()
              const followId = followItem.getAttribute('data-dws-follow-session')
              if (switcher !== null) closeSwitcher(false)
              if (followId) {
                const followUi = serviceOf('uiWorkspace')
                if (followUi !== null && followUi !== undefined && typeof followUi.openSession === 'function') {
                  try {
                    const followResult = followUi.openSession(followId)
                    if (followResult !== null && followResult !== undefined && typeof followResult.catch === 'function') {
                      followResult.catch(error => warn(error, 'open followed session'))
                    }
                  } catch (error) { warn(error, 'open followed session') }
                }
              }
              return
            }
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
            const pickedSort = event.target.closest('[data-dws-switch-sort]')
            if (pickedSort !== null) {
              event.preventDefault()
              event.stopPropagation()
              if (pickedSort.disabled || pickedSort.getAttribute('data-dws-sorting') === '1') return
              pickedSort.disabled = true
              pickedSort.setAttribute('data-dws-sorting', '1')
              const originalLabel = pickedSort.getAttribute('aria-label')
              autoSortWorkspaces().then(() => {
                const chip = switcher === null ? null : switcher.chip
                closeSwitcher(false)
                if (chip !== null && chip !== undefined && chip.isConnected) openSwitcher(chip)
              }).catch(error => {
                pickedSort.disabled = false
                pickedSort.removeAttribute('data-dws-sorting')
                if (pickedSort.isConnected) {
                  pickedSort.setAttribute('title', translate('autoSortFailed') + ' ' + errorText(error))
                  pickedSort.setAttribute('aria-label', translate('autoSortFailed') + ' ' + errorText(error))
                } else if (originalLabel) {
                  warn(error, 'auto sort')
                }
              })
              return
            }
            const pickedToggle = event.target.closest('[data-dws-switch-toggle]')
            if (pickedToggle !== null) {
              event.preventDefault()
              event.stopPropagation()
              toggleSwitcherNode(pickedToggle.getAttribute('data-dws-switch-toggle'))
              return
            }
            const pickedSwitch = event.target.closest('[data-dws-switch-id]')
            if (pickedSwitch !== null) {
              event.preventDefault()
              event.stopPropagation()
              const nextId = pickedSwitch.getAttribute('data-dws-switch-id')
              if (pickedSwitch.getAttribute('data-dws-switch-has-children') === '1'
                && pickedSwitch.getAttribute('data-dws-switch-expanded') !== 'true') {
                toggleSwitcherNode(nextId, true)
                return
              }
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
        }
        document.addEventListener('click', onClick, true)
        document.addEventListener('dragstart', onRelationDragStart, true)
        document.addEventListener('dragover', onRelationDragOver, true)
        document.addEventListener('drop', onRelationDrop, true)
        document.addEventListener('dragend', onRelationDragEnd, true)
        const onFollowColorInput = (event) => {
          const target = event.target
          if (target === null || target === undefined || typeof target.matches !== 'function') return
          if (target.closest('[' + FOLLOW_PANEL_ATTR + ']') === null) return
          if (target.matches('[data-dws-follow-color-input]')) {
            setFollowColor(target.getAttribute('data-dws-follow-color-input'), target.value)
          }
        }
        document.addEventListener('input', onFollowColorInput, true)
        document.addEventListener('change', onFollowColorInput, true)
        const stepSwitcherFocus = (delta) => {
          const items = Array.prototype.slice.call(switcher.root.querySelectorAll('[data-dws-switch-id]'))
            .filter(item => item.closest('[hidden]') === null)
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
        const storeDisposers = []
        const watchStore = (store, label) => {
          if (store === null || store === undefined || typeof store.subscribe !== 'function') return
          try {
            const off = store.subscribe(() => scheduleSync())
            if (typeof off === 'function') storeDisposers.push(off)
          } catch (error) { warn(error, label) }
        }
        const uiService = serviceOf('uiSession')
        watchStore(uiService !== null && uiService !== undefined ? uiService.sessionStatus : null, 'watch session status')
        const sessionService = serviceOf('sessions')
        watchStore(sessionService !== null && sessionService !== undefined ? sessionService.list : null, 'watch sessions')
        const workspaceService = serviceOf('workspaces')
        watchStore(workspaceService !== null && workspaceService !== undefined ? workspaceService.list : null, 'watch workspaces')
        return () => {
          document.removeEventListener('click', onClick, true)
          document.removeEventListener('dragstart', onRelationDragStart, true)
          document.removeEventListener('dragover', onRelationDragOver, true)
          document.removeEventListener('drop', onRelationDrop, true)
          document.removeEventListener('dragend', onRelationDragEnd, true)
          document.removeEventListener('input', onFollowColorInput, true)
          document.removeEventListener('change', onFollowColorInput, true)
          document.removeEventListener('keydown', onKeyDown, true)
          window.removeEventListener('scroll', onDismiss, true)
          window.removeEventListener('resize', onDismiss)
          window.removeEventListener('resize', onResize)
          for (const off of storeDisposers) {
            try { off() } catch (error) { /* already gone */ }
          }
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
        yield ctx.slots.register({ name: 'contextMenu.icon', key: 'workspace.decorAdd' }, () =>
          h('svg', {
            width: 16,
            height: 16,
            viewBox: '0 0 16 16',
            fill: 'none',
            'aria-hidden': 'true',
          },
          h('path', { d: 'M2.5 4.5h4l1 1.5h6v7h-11z', stroke: 'currentColor', 'stroke-width': 1.2, 'stroke-linejoin': 'round' }),
          h('path', { d: 'M10.5 8.8v4.2M8.4 10.9h4.2', stroke: 'currentColor', 'stroke-width': 1.3, 'stroke-linecap': 'round' })))
      })), 'workspace-decor: menu icon')
      ctx.effect(() => safe('context menu', () => ctx.contextMenus.register({
        id: 'workspace.decor',
        target: 'workspace',
        order: 180,
        resolve: ({ workspaceId, displayTitle }) => {
          const found = workspaceItems().find(item => item !== null && item !== undefined && item.workspaceId === workspaceId) || null
          const path = found !== null && typeof found.path === 'string' ? found.path : undefined
          const title = displayTitle || (found !== null ? found.title || found.workspaceId : workspaceId)
          const payload = { workspaceId, displayTitle: title, path, parentId: workspaceId }
          return [
            {
              id: 'decor',
              label: t('menu'),
              icon: { key: 'workspace.decor' },
              run: () => openDialog(payload),
            },
            {
              id: 'workspace-add-child',
              label: t('sub.create'),
              icon: { key: 'workspace.decorAdd' },
              run: () => openDialog({
                mode: 'create',
                workspaceId,
                parentId: workspaceId,
                path,
                displayTitle: title,
                originDialog: { workspaceId, displayTitle: title, path },
              }),
            },
          ]
        },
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
      inject: ['slots', 'contextMenus', 'locale', 'workspaces', 'uiWorkspace', 'sessions', 'uiSession', 'uiSession.sessionStatus'],
      apply,
    }
  },
})
