// Page Compte : champs, photo de profil, enfants, sauvegarde sur l'appareil (localStorage, pas de serveur).
(() => {
const KEY = 'sk8-compte'
const form = document.querySelector('.acct')
const main = form.querySelector('.acct-main')
const kids = form.querySelector('.acct-kids')
const tpl = document.getElementById('kid')
const photo = document.querySelector('.avatar-photo')
const picto = document.querySelector('.avatar-picto')
const fileInput = document.querySelector('.avatar-input')
const saveBtn = form.querySelector('.acct-save')
const SAVE = saveBtn.textContent

const fieldsOf = (el) => Object.fromEntries([...el.querySelectorAll('input')].map((i) => [i.name, i.value]))
const fill = (el, data = {}) => el.querySelectorAll('input').forEach((i) => { i.value = data[i.name] ?? '' })

// le champ actif reste visible au-dessus du clavier
form.addEventListener('focusin', (e) => {
  const field = e.target.closest('.field')
  if (!field) return
  setTimeout(() => {
    const vv = window.visualViewport, r = field.getBoundingClientRect()
    const bottom = vv ? vv.offsetTop + vv.height : innerHeight
    if (r.top < 90 || r.bottom > bottom - 16) field.scrollIntoView({ block: 'center' })
  }, 350)
})

// Photo de profil : réduite à 300 px max, coupée dans le rond (CSS), le + reste au-dessus pour la changer
function showPhoto(src) {
  photo.src = src
  photo.hidden = !src
  picto.hidden = !!src
}
// galerie désactivée dans les paramètres : bouton grisé + petit message
let prefs = { galerie: true }
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem('sk8-reglages')) } } catch {}
const addBtn = document.querySelector('.avatar-add'), toast = document.querySelector('.acct-toast')
addBtn.classList.toggle('is-off', !prefs.galerie)
let toastTimer
addBtn.addEventListener('click', () => {
  if (prefs.galerie) return fileInput.click()
  toast.classList.add('is-on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => toast.classList.remove('is-on'), 4000)
})
fileInput.addEventListener('change', async () => {
  const file = fileInput.files[0]
  fileInput.value = ''
  if (!file) return
  const img = new Image()
  img.src = URL.createObjectURL(file)
  try { await img.decode() } catch { return }
  const k = Math.min(1, 300 / Math.max(img.naturalWidth, img.naturalHeight))
  const c = document.createElement('canvas')
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k)
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  URL.revokeObjectURL(img.src)
  showPhoto(c.toDataURL('image/jpeg', 0.85))
})

// Enfants : un bloc PRÉNOM / ÂGE / NIVEAU par appui sur le +, supprimable avec le –
const liveKids = () => [...kids.children].filter((k) => !k.classList.contains('is-leaving'))
const renumber = () => liveKids().forEach((k, i) => { k.querySelector('.acct-kid-title').textContent = `ENFANT ${i + 1}` })

function addKid(data, animate) {
  const el = tpl.content.firstElementChild.cloneNode(true)
  fill(el, data)
  el.querySelector('.acct-del').addEventListener('click', () => removeKid(el))
  kids.append(el)
  renumber()
  if (!animate) return el.removeAttribute('data-reveal')
  if (typeof reveal === 'function' && !reduced) { gsap.set(el, P.from); reveal(el, 0) } else el.style.opacity = 1
  requestAnimationFrame(() => {
    if (window.lenis) { window.lenis.resize(); window.lenis.scrollTo(el, { offset: -140 }) } else el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  })
}

// Suppression : inverse de l'apparition (descend, flou, s'efface), puis le bloc se replie et ce qui suit remonte.
// Enregistré seulement au prochain SAUVEGARDER.
function removeKid(el) {
  if (el.classList.contains('is-leaving')) return
  el.classList.add('is-leaving')
  renumber()
  const done = () => { el.remove(); window.lenis?.resize() }
  if (typeof gsap === 'undefined' || reduced) return done()
  gsap.killTweensOf(el)
  gsap.timeline({ onComplete: done })
    .to(el, { ...P.from, duration: 0.6, ease: 'power2.in' })
    .to(el, { height: 0, paddingTop: 0, overflow: 'hidden', duration: 0.5, ease: 'power2.inOut' })
}
form.querySelector('.acct-add').addEventListener('click', () => addKid({}, true))

// Sauvegarder : tout dans le localStorage, retour « SAUVEGARDÉ ✓ » 2 s
let timer
saveBtn.addEventListener('click', () => {
  const data = { ...fieldsOf(main), photo: photo.hidden ? '' : photo.src, kids: liveKids().map(fieldsOf) }
  try { localStorage.setItem(KEY, JSON.stringify(data)) } catch { saveBtn.textContent = 'ESPACE PLEIN'; return }
  saveBtn.textContent = 'SAUVEGARDÉ ✓'
  clearTimeout(timer)
  timer = setTimeout(() => { saveBtn.textContent = SAVE }, 2000)
})

// À l'ouverture : la page se remplit avec ce qui a été enregistré
let saved = null
try { saved = JSON.parse(localStorage.getItem(KEY)) } catch {}
if (saved) {
  fill(main, saved)
  if (saved.photo) showPhoto(saved.photo)
  ;(saved.kids || []).forEach((k) => addKid(k, false)) // ce qui a été enregistré, même 0 enfant
} else addKid({}, false) // rien jamais enregistré : un bloc « ENFANT 1 » vide par défaut
})()
