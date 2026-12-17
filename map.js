// Carte : déplacement au doigt / à la souris avec élan (façon Plans), dézoom à deux doigts, bloquée aux bords du dessin
const map = document.querySelector('.map')
const clip = map.querySelector('.map-clip')
const pan = map.querySelector('.map-pan')

// Repère : coordonnées dans .map-pan (posé à 17.5/10.984 du cadre), avant zoom.
// Image 922 × 519 à -257/-104 ; le PNG est transparent autour du dessin, qui occupe x 51→849, y 9→511 de l'image,
// soit x -206→592, y -95→407 dans .map-pan. Intérieur du cadre (contour intérieur de rectangle2.svg) : 4.5→390.45 × 5.28→259.45
const PX = 17.5, PY = 10.984
const D = { l: -206, r: 592, t: -95, b: 407 }
const F = { l: 4.5, r: 390.45, t: 5.28, b: 259.45 }
const MAX_S = 1 // cadrage Figma = zoom maximum (on peut y revenir en zoomant)
const MIN_S = Math.max((F.r - F.l) / (D.r - D.l), (F.b - F.t) / (D.b - D.t)) // le dessin couvre encore tout le cadre
const DECEL = 0.998 // vitesse conservée par ms (décélération normale d'un scroll iOS)

let x = 0, y = 0, s = 1, vx = 0, vy = 0, last = null, raf = 0
const pts = new Map() // doigts posés : id -> {x, y}
let pinch = null // { d, mx, my } : écart et milieu des deux doigts au dernier mouvement
let tap = null // appui en cours : { x, y, t, off } ; off = a bougé de 6 px, ou deux doigts → c'est un geste, pas un appui
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const apply = () => {
  pan.style.transform = `translate(${x}px, ${y}px) scale(${s})`
  pan.style.setProperty('--k', 1 / s) // les étiquettes gardent leur taille
}

// translation permise au zoom s pour que le dessin couvre toujours l'intérieur du cadre
function move(nx, ny) {
  const cx = clamp(nx, F.r - PX - D.r * s, F.l - PX - D.l * s)
  const cy = clamp(ny, F.b - PY - D.b * s, F.t - PY - D.t * s)
  if (cx !== nx) vx = 0 // bord atteint : l'élan s'arrête sur cet axe
  if (cy !== ny) vy = 0
  x = cx; y = cy; apply()
}

// point de l'écran -> repère de .map-pan avant translation/zoom
function local(cx, cy) {
  const r = clip.getBoundingClientRect()
  return { mx: cx - r.left - PX, my: cy - r.top - PY }
}

// Zoom autour d'un point (mx, my) : ce point de la carte reste sous le doigt / la souris, puis décalage (dx, dy).
// Utilisé par le pinch tactile, le pinch au trackpad (Chrome, Firefox, Safari) et la molette.
function zoomAt(ns, mx, my, dx = 0, dy = 0) {
  ns = clamp(ns, MIN_S, MAX_S)
  const k = ns / s
  s = ns
  move(mx - (mx - x) * k + dx, my - (my - y) * k + dy)
}

function twoFingers() {
  const [a, b] = [...pts.values()]
  return { d: Math.hypot(b.x - a.x, b.y - a.y), ...local((a.x + b.x) / 2, (a.y + b.y) / 2) }
}

// Au chargement : zoom minimum, dessin centré dans le cadre (move() garde les limites aux bords)
s = MIN_S
move((F.l + F.r) / 2 - PX - s * (D.l + D.r) / 2, (F.t + F.b) / 2 - PY - s * (D.t + D.b) / 2)

map.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return
  if (!pts.size) tap = { x: e.clientX, y: e.clientY, t: e.timeStamp, off: false }
  else if (tap) tap.off = true
  cancelAnimationFrame(raf)
  pan.style.willChange = 'transform' // calque GPU pendant le mouvement seulement
  map.setPointerCapture(e.pointerId)
  map.classList.add('is-dragging')
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
  vx = vy = 0
  last = { x: e.clientX, y: e.clientY, t: e.timeStamp }
  if (pts.size === 2) pinch = twoFingers()
})

map.addEventListener('pointermove', (e) => {
  if (!pts.has(e.pointerId)) return
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) >= 6) tap.off = true
  if (pinch) {
    // zoom centré entre les deux doigts : le point de la carte sous le milieu suit le milieu
    const p = twoFingers()
    zoomAt(s * (p.d / pinch.d), pinch.mx, pinch.my, p.mx - pinch.mx, p.my - pinch.my)
    pinch = p
    return
  }
  const dx = e.clientX - last.x, dy = e.clientY - last.y, dt = Math.max(1, e.timeStamp - last.t)
  // vitesse lissée (px/ms) sur les derniers mouvements
  vx = 0.8 * (dx / dt) + 0.2 * vx
  vy = 0.8 * (dy / dt) + 0.2 * vy
  last = { x: e.clientX, y: e.clientY, t: e.timeStamp }
  move(x + dx, y + dy)
})

function release(e) {
  if (!pts.delete(e.pointerId)) return
  if (pts.size === 1) { // fin du pinch : le doigt restant reprend le déplacement, sans saut
    pinch = null
    const [q] = pts.values()
    vx = vy = 0
    last = { x: q.x, y: q.y, t: e.timeStamp }
    return
  }
  if (pts.size) return
  if (tap && !tap.off && e.type === 'pointerup' && e.timeStamp - tap.t < 300) onTap(tap.x, tap.y)
  tap = null
  if (e.timeStamp - last.t > 80) vx = vy = 0 // doigt immobile avant le lâcher : pas d'élan
  last = null
  map.classList.remove('is-dragging')
  let prev = performance.now()
  const glide = (now) => {
    const dt = now - prev; prev = now
    const k = Math.pow(DECEL, dt)
    move(x + vx * dt, y + vy * dt)
    vx *= k; vy *= k
    if (Math.hypot(vx, vy) > 0.01) raf = requestAnimationFrame(glide)
    else pan.style.willChange = '' // à l'arrêt : Safari redessine la carte en pleine résolution
  }
  raf = requestAnimationFrame(glide)
}
map.addEventListener('pointerup', release)
map.addEventListener('pointercancel', release)

// Trackpad / souris. Pinch au trackpad dans Chrome et Firefox = wheel + ctrlKey ; molette seule = petit pas de zoom.
// La page ne défile pas au-dessus de la carte (Lenis l'ignore déjà via prevent).
let gesture = null // pinch au trackpad Safari en cours : { s0 }
map.addEventListener('wheel', (e) => {
  e.preventDefault()
  if (gesture) return // Safari envoie déjà gesturechange pour ce pinch
  const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1)
  const { mx, my } = local(e.clientX, e.clientY)
  zoomAt(s * Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.001)), mx, my)
}, { passive: false })

// Safari (Mac) : pinch au trackpad = gesture* avec e.scale cumulé depuis le début du geste.
// Sur iPhone, ces événements accompagnent le pinch tactile déjà géré par les pointeurs : on ne zoome pas deux fois,
// mais on garde preventDefault pour que la page elle-même ne zoome jamais sur la carte.
map.addEventListener('gesturestart', (e) => { e.preventDefault(); gesture = { s0: s } })
map.addEventListener('gesturechange', (e) => {
  e.preventDefault()
  if (!gesture || pts.size) return
  const { mx, my } = local(e.clientX, e.clientY)
  zoomAt(gesture.s0 * e.scale, mx, my)
})
map.addEventListener('gestureend', (e) => { e.preventDefault(); gesture = null })

// Appui court sur une étiquette : son adresse sous le cadre de la carte (lien vers Plans). Même étiquette ou ailleurs : fermé.
const addr = document.querySelector('.map-addr')
const tags = [...map.querySelectorAll('.tag')]
let current = null
function onTap(cx, cy) {
  // zone tactile ≥ 44 px de haut autour de chaque étiquette, sans changer son apparence
  const hit = tags.find((t) => {
    const r = t.getBoundingClientRect(), pad = Math.max(0, (44 - r.height) / 2)
    return cx >= r.left && cx <= r.right && cy >= r.top - pad && cy <= r.bottom + pad
  })
  select(hit && hit !== current ? hit : null)
}
function select(tag) {
  current?.nextElementSibling.classList.remove('is-active')
  current = tag
  if (!tag) return addr.classList.remove('is-on')
  tag.nextElementSibling.classList.add('is-active')
  addr.querySelector('.map-addr-txt').textContent = tag.dataset.addr
  addr.classList.remove('is-nudge'); void addr.offsetWidth; addr.classList.add('is-nudge') // la flèche « → Y ALLER » rejoue son aller-retour
  addr.href = `https://maps.apple.com/?q=${encodeURIComponent(tag.dataset.addr)}`
  addr.setAttribute('aria-label', `${tag.dataset.addr} : y aller avec Plans`)
  addr.classList.add('is-on')
}
// au toucher, l'adresse s'enfonce légèrement
addr.addEventListener('pointerdown', () => addr.classList.add('is-press'))
;['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => addr.addEventListener(t, () => addr.classList.remove('is-press')))

// Recentrer la carte en douceur sur une étiquette (au zoom actuel, dans les limites) puis afficher son adresse.
// Utilisé par la ligne de rendez-vous au-dessus de la carte (data-park).
function focusTag(tag) {
  cancelAnimationFrame(raf)
  vx = vy = 0
  const px = tag.offsetLeft + tag.offsetWidth / 2, py = tag.offsetTop + tag.offsetHeight / 2
  const x0 = x, y0 = y, x1 = (F.l + F.r) / 2 - PX - s * px, y1 = (F.t + F.b) / 2 - PY - s * py
  const t0 = performance.now(), D = 700
  pan.style.willChange = 'transform'
  const step = (now) => {
    const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3) // ease-out
    move(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e) // move() garde la carte dans ses limites
    if (k < 1) raf = requestAnimationFrame(step)
    else pan.style.willChange = ''
  }
  raf = requestAnimationFrame(step)
  select(tag)
}
document.querySelectorAll('button[data-park]').forEach((btn) => btn.addEventListener('click', () => {
  focusTag(map.querySelector(`.tag[data-park="${btn.dataset.park}"]`))
}))
