// Pop-up menu (Figma « POP UP » 301:665) ouvert par l'icône utilisateur du header, et mode nuit / jour.
// Le thème est déjà posé avant le premier affichage par le petit script du <head> de chaque page.
(() => { // portée locale : ne pas toucher aux globales de motion.js / chat.js ni à window.open/close
const root = document.documentElement
// Compte / Paramètres : la flèche retour rouvre le pop-up sur la page d'où on l'avait ouvert
const back = document.querySelector('.back')
if (back) {
  let from = 'index.html'
  try { from = sessionStorage.getItem('sk8-menu-from') || from } catch {}
  back.href = `${from}#menu`
}

const picto = document.querySelector('.page .header .picto')
if (!picto) return // page Compte : header sans icône utilisateur, pas de pop-up (le thème reste appliqué)

const popup = document.createElement('div')
popup.className = 'popup'
popup.hidden = true
popup.setAttribute('role', 'dialog')
popup.setAttribute('aria-modal', 'true')
popup.setAttribute('aria-label', 'Menu')
popup.innerHTML = `<div class="popup-col">
  ${document.querySelector('.page .header').outerHTML}
  <ul class="popup-menu">
    <li><a href="compte.html">COMPTE</a></li>
    <li><a href="parametres.html">ParamÈTRES</a></li>
    <li><button type="button" class="popup-theme">MODE NUIT/JOUR</button></li>
  </ul>
  <p class="footer">@studiopipo</p>
</div>`
document.body.append(popup)
const items = [...popup.querySelectorAll('.popup-menu li')]

// l'icône utilisateur (page et pop-up) devient un bouton accessible au clavier
const pictos = [picto, popup.querySelector('.header .picto')]
pictos.forEach((el) => {
  el.setAttribute('role', 'button')
  el.setAttribute('tabindex', '0')
  el.setAttribute('aria-label', 'Menu')
  el.addEventListener('click', toggle)
  el.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), toggle()))
})

function open() {
  popup.hidden = false
  picto.setAttribute('aria-expanded', 'true')
  if (window.lenis) window.lenis.stop(); else root.style.overflow = 'hidden'
  // même apparition que le reste du site (motion.js), en cascade de haut en bas
  if (typeof reduced !== 'undefined' && !reduced) {
    gsap.killTweensOf(items)
    gsap.fromTo(items, P.from, { y: 0, opacity: 1, filter: 'blur(0px)', clearProps: 'transform,filter', duration: P.duration, ease: P.ease, stagger: P.stagger, delay: 0.1 })
  }
  popup.querySelector('.header .picto').focus({ preventScroll: true })
}

function close() {
  popup.hidden = true
  picto.setAttribute('aria-expanded', 'false')
  if (window.lenis) window.lenis.start(); else root.style.overflow = ''
  picto.focus({ preventScroll: true })
}

function toggle() { popup.hidden ? open() : close() }
// retour depuis Compte / Paramètres : on arrive avec #menu, le pop-up est déjà ouvert
popup.addEventListener('click', (e) => {
  if (e.target.closest('.popup-menu a')) try { sessionStorage.setItem('sk8-menu-from', location.pathname.split('/').pop() || 'index.html') } catch {}
})
if (location.hash === '#menu') { history.replaceState(null, '', location.pathname + location.search); open() }
addEventListener('keydown', (e) => e.key === 'Escape' && !popup.hidden && close())

// Mode nuit / jour : bascule avec un fondu court, choix mémorisé pour toutes les pages
popup.querySelector('.popup-theme').addEventListener('click', () => {
  root.classList.add('theming')
  const night = root.classList.toggle('night')
  try { localStorage.setItem('sk8-theme', night ? 'night' : 'day') } catch {}
  clearTimeout(root._themeTimer)
  root._themeTimer = setTimeout(() => root.classList.remove('theming'), 400)
})
})()
