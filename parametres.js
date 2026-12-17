// Page Paramètres : préférences du site (le navigateur garde ses propres autorisations), enregistrées dans le localStorage.
// Lues par chat.js (micro, hauts parleurs, galerie) et compte.js (galerie). Tout est sur ON par défaut.
(() => {
const KEY = 'sk8-reglages'
let prefs = { micro: true, hp: true, galerie: true, notif: true }
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(KEY)) } } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch {} }

const iosSafari = /iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone
const note = document.querySelector('.prm-note')

// place le rond sur ON ou OFF (centré sur le mot), avec ou sans transition
function show(row, on, animate = true) {
  const ring = row.querySelector('.prm-ring')
  const onB = row.querySelector('.prm-on'), offB = row.querySelector('.prm-off')
  ring.style.transition = animate ? '' : 'none'
  ring.style.transform = on ? '' : `translateX(${textCenter(offB) - textCenter(onB)}px)`
  onB.setAttribute('aria-pressed', on)
  offB.setAttribute('aria-pressed', !on)
  if (!animate) ring.offsetWidth, (ring.style.transition = '')
}
function textCenter(btn) {
  const r = document.createRange(); r.selectNodeContents(btn)
  const b = r.getBoundingClientRect()
  return b.left + b.width / 2 - btn.closest('.prm-row').getBoundingClientRect().left
}

// demande l'autorisation du navigateur quand on repasse sur ON ; refus → retour sur OFF
async function ask(key) {
  if (key === 'micro' && navigator.mediaDevices?.getUserMedia) {
    try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((t) => t.stop()) }
    catch (e) { return e.name !== 'NotAllowedError' && e.name !== 'SecurityError' }
  }
  if (key === 'notif' && 'Notification' in window) {
    const r = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
    return r !== 'denied'
  }
  return true
}

document.querySelectorAll('.prm-row').forEach((row) => {
  const key = row.dataset.key
  row.querySelector('.prm-on').addEventListener('click', async () => {
    if (prefs[key]) return
    show(row, true)
    const ok = await ask(key)
    prefs[key] = ok
    save()
    if (!ok) show(row, false)
  })
  row.querySelector('.prm-off').addEventListener('click', () => {
    prefs[key] = false
    save()
    show(row, false)
  })
})

// polices chargées avant de mesurer la position des mots
document.fonts.ready.then(() => document.querySelectorAll('.prm-row').forEach((row) => show(row, prefs[row.dataset.key], false)))
// sur iPhone hors écran d'accueil, les notifications web ne sont pas disponibles : petite phrase sous la ligne
note.hidden = !iosSafari
})()
