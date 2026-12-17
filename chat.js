// Barre de message fonctionnelle (Discussion) : texte, vocal, photo. Tout reste en mémoire sur l'appareil.
const chat = document.querySelector('.chat')
const thread = document.querySelector('.thread')
const input = document.querySelector('.bar input.placeholder')
const micBtn = document.querySelector('.bar .micro')
const photoBtn = document.querySelector('.bar .galerie')
const photoInput = document.querySelector('.photo-input')
const toast = document.querySelector('.chat-toast')
const PLACEHOLDER = input.placeholder
// préférences de la page Paramètres (ON par défaut)
let prefs = { micro: true, hp: true, galerie: true }
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem('sk8-reglages')) } } catch {}
const OFF_MSG = { micro: 'Micro désactivé dans les ', hp: 'Hauts parleurs coupés dans les ', galerie: 'Galerie désactivée dans les ' }
const offSay = (k) => say(`${OFF_MSG[k]}<a href="parametres.html">paramètres</a>`, true)
micBtn.classList.toggle('is-off', !prefs.micro)
photoBtn.classList.toggle('is-off', !prefs.galerie)

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

function scrollToEnd(immediate = false) {
  const y = document.documentElement.scrollHeight - innerHeight
  if (window.lenis) { window.lenis.resize(); window.lenis.scrollTo(y, { immediate, force: true }) } else scrollTo(0, y)
}

// la page grandit avec le fil : bas du dernier message + 42px (écart de la maquette) + zone fixe
function fitPage() {
  chat.style.setProperty('--thread-end', `${thread.offsetTop + thread.offsetHeight + 42}px`)
}

let toastTimer
function say(text, html = false) {
  toast[html ? 'innerHTML' : 'textContent'] = text
  toast.classList.add('is-on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => toast.classList.remove('is-on'), 4000)
}

// Photo de profil enregistrée par la page Compte (même clé), lue à l'affichage, jamais recopiée
function profilePhoto() {
  try { return JSON.parse(localStorage.getItem('sk8-compte'))?.photo || '' } catch { return '' }
}
function applyAvatar(el, src) {
  let img = el.querySelector('.avatar-c')
  el.classList.toggle('has-photo', !!src)
  if (!src) return img?.remove()
  if (!img) {
    img = Object.assign(document.createElement('img'), { className: 'avatar-c', alt: '' })
    el.querySelector('.ellipse').prepend(img) // sous le trait du rond
  }
  if (img.src !== src) img.src = src
}
// retour sur la Discussion après un passage par Compte (bouton retour, cache de Safari) ou autre onglet : on relit la photo
const refreshAvatars = () => { const src = profilePhoto(); thread.querySelectorAll('.msg-c.mine').forEach((el) => applyAvatar(el, src)) }
addEventListener('pageshow', refreshAvatars)
addEventListener('storage', (e) => e.key === 'sk8-compte' && refreshAvatars())
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && refreshAvatars())

// Bulle à droite, même dessin que celles de C, avec l'effet d'apparition du site
function addBubble(body) {
  const el = document.createElement('div')
  el.className = 'msg-c mine'
  el.innerHTML = `<p class="letter">C</p>
    <div class="ellipse"><img src="ressources/svg/ellipse-c.svg" alt=""></div>
    <div class="trait"><img src="ressources/svg/trait-c.svg" alt=""></div>`
  el.prepend(body)
  applyAvatar(el, profilePhoto())
  thread.append(el)
  fitPage()
  if (typeof reveal === 'function' && !reduced) { gsap.set(el, P.from); reveal(el, 0) }
  requestAnimationFrame(() => scrollToEnd())
}

const body = (cls = '') => Object.assign(document.createElement('div'), { className: `msg-body ${cls}`.trim() })

// 1. Texte -------------------------------------------------------------
input.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing) return
  e.preventDefault()
  const text = input.value.trim()
  if (!text) return
  const b = body()
  b.textContent = text
  addBubble(b)
  input.value = ''
  input.focus({ preventScroll: true }) // le clavier reste ouvert pour enchaîner, comme WhatsApp
})

// Clavier : la zone fixe remonte juste au-dessus (visualViewport, iOS et Android)
const vv = window.visualViewport
// Sur iOS, la barre de Safari qui réapparaît en remontant change aussi visualViewport : on ne compte le clavier
// que si le champ a le focus et que l'écart est franc, sinon la page était ramenée en bas à chaque remontée.
function onViewport() {
  const gap = Math.round(innerHeight - vv.height - vv.offsetTop)
  const kb = document.activeElement === input && gap > 120 ? gap : 0
  const was = chat.classList.contains('kb-open')
  chat.style.setProperty('--kb', `${kb}px`)
  chat.classList.toggle('kb-open', kb > 0)
  if (kb > 0 && !was) requestAnimationFrame(() => scrollToEnd(true)) // on voit ce qu'on écrit et les derniers messages
}
if (vv) { vv.addEventListener('resize', onViewport); vv.addEventListener('scroll', onViewport); input.addEventListener('blur', onViewport) }

// 2. Vocal ---------------------------------------------------------------
const PLAY = '<svg viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M17.2 2.6c7.9.2 14.3 6.6 14.1 14.6-.1 8-6.7 14.3-14.6 14.1C8.8 31.2 2.5 24.6 2.7 16.7 2.9 8.8 9.4 2.4 17.2 2.6Z"/><path d="M13.1 10.4l10.6 6.4-10.4 6.9.2-13.3Z"/></svg>'
const PAUSE = '<svg viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M17.2 2.6c7.9.2 14.3 6.6 14.1 14.6-.1 8-6.7 14.3-14.6 14.1C8.8 31.2 2.5 24.6 2.7 16.7 2.9 8.8 9.4 2.4 17.2 2.6Z"/><path d="M13.6 10.8l-.2 12.6M20.6 10.6l.3 12.8"/></svg>'

function addVoice(url, seconds) {
  const b = body('voice')
  b.innerHTML = `<button type="button" aria-label="Lire le message vocal">${PLAY}</button><span>${fmt(seconds)}</span>`
  const [btn, time] = b.children
  const audio = new Audio(url)
  const show = (playing) => { btn.innerHTML = playing ? PAUSE : PLAY; btn.setAttribute('aria-label', playing ? 'Mettre en pause' : 'Lire le message vocal') }
  audio.muted = !prefs.hp // hauts parleurs coupés dans les paramètres : lecture muette
  btn.addEventListener('click', () => { if (!prefs.hp && audio.paused) offSay('hp'); audio.paused ? audio.play() : audio.pause() })
  audio.addEventListener('play', () => show(true))
  audio.addEventListener('pause', () => show(false))
  audio.addEventListener('timeupdate', () => { time.textContent = fmt(audio.currentTime) })
  audio.addEventListener('ended', () => { show(false); time.textContent = fmt(seconds) })
  addBubble(b)
}

let rec = null // { recorder, stream, chunks, start, timer }
async function startRec() {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    return say('Micro indisponible ici : la page doit être ouverte en https.')
  }
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch (err) {
    return say(err.name === 'NotAllowedError' ? 'Accès au micro refusé. Autorise-le dans les réglages du navigateur.' : 'Impossible d’utiliser le micro.')
  }
  const type = ['audio/webm', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported(t))
  const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined)
  const chunks = []
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  rec = { recorder, stream, chunks, start: Date.now() }
  recorder.start()
  micBtn.classList.add('is-rec')
  micBtn.setAttribute('aria-label', 'Arrêter et envoyer le vocal')
  input.readOnly = true
  input.value = ''
  const tick = () => { input.placeholder = `Enregistrement… ${fmt((Date.now() - rec.start) / 1000)}` }
  tick()
  rec.timer = setInterval(tick, 250)
}

function stopRec() {
  const { recorder, stream, chunks, start, timer } = rec
  rec = null
  clearInterval(timer)
  const seconds = (Date.now() - start) / 1000
  recorder.onstop = () => {
    stream.getTracks().forEach((t) => t.stop())
    if (chunks.length) addVoice(URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType })), seconds)
  }
  recorder.stop()
  micBtn.classList.remove('is-rec')
  micBtn.setAttribute('aria-label', 'Enregistrer un message vocal')
  input.readOnly = false
  input.placeholder = PLACEHOLDER
}

micBtn.addEventListener('click', () => (rec ? stopRec() : prefs.micro ? startRec() : offSay('micro')))

// 3. Photo ---------------------------------------------------------------
photoBtn.addEventListener('click', () => (prefs.galerie ? photoInput.click() : offSay('galerie')))
photoInput.addEventListener('change', () => {
  const file = photoInput.files[0]
  photoInput.value = ''
  if (!file) return
  const b = body('photo-body')
  b.innerHTML = `<img class="shot" alt="Photo envoyée"><img src="ressources/svg/carre-info.svg" alt="">`
  const img = b.firstChild
  img.onload = () => addBubble(b)
  img.src = URL.createObjectURL(file)
})
