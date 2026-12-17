// Apparitions + scroll fluide : effet repris de Typocard (src/motion.js), preset « slow » (défaut du site Typocard)
gsap.registerPlugin(ScrollTrigger)

const P = {
  duration: 2,
  ease: 'power4.out',
  from: { y: 40, opacity: 0, filter: 'blur(8px)' }, // animé vers y 0 / opacity 1 / sans flou
  delayBase: 0.25, // s, à l'arrivée sur la page : délai = delayBase + (top / hauteur visible) × delayRange
  delayRange: 1.2,
  stagger: 0.18, // s, entre éléments qui entrent ensemble au scroll
  scrollStart: 'top bottom+=120', // démarre 120px avant que l'élément entre à l'écran
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

// Scroll fluide à la molette et au trackpad (Lenis, même réglage que Typocard).
// Au doigt, scroll natif d'iOS / Android : syncTouch causait des blocages (Discussion, Shots).
const LENIS = { lerp: 0.1, wheelMultiplier: 1, smoothWheel: true, syncTouch: false, autoRaf: false }
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
// <body data-start="end"> (Discussion) : la page s’ouvre en bas, sur le dernier message
const startAtEnd = document.body.dataset.start === "end"
const startY = () => (startAtEnd ? document.documentElement.scrollHeight - innerHeight : 0)
window.scrollTo(0, startY())
if (!reduced) {
  // un seul défilement, celui de la page ; la carte de la home gère ses propres gestes
  const lenis = new Lenis({ ...LENIS, prevent: (n) => n.classList.contains("map") })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((t) => lenis.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)
  window.lenis = lenis
}
const toStart = () => (window.lenis ? (window.lenis.resize(), window.lenis.scrollTo(startY(), { immediate: true, force: true })) : scrollTo(0, startY()))
addEventListener("load", () => requestAnimationFrame(toStart))
addEventListener("pageshow", (e) => e.persisted && toStart())

const items = [...document.querySelectorAll('[data-reveal]')]
// data-reveal-with=".sélecteur" : autre élément qui apparaît en même temps (photo sous le cadre « shots of the day »)
const partsOf = (el) => [el, ...(el.dataset.revealWith ? document.querySelectorAll(el.dataset.revealWith) : [])]

const revealed = new Set()
function reveal(el, delay) {
  if (revealed.has(el)) return
  revealed.add(el)
  gsap.to(partsOf(el), { y: 0, opacity: 1, filter: 'blur(0px)', clearProps: 'transform,filter', duration: P.duration, ease: P.ease, delay })
}

async function start() {
  if (reduced) return items.forEach((el) => gsap.set(partsOf(el), { opacity: 1 }))
  document.body.offsetHeight
  await document.fonts.ready
  items.forEach((el) => gsap.set(partsOf(el), P.from))
  const below = []
  items.forEach((el) => {
    const bottom = innerHeight
    const { top, bottom: elBottom } = el.getBoundingClientRect()
    // au-dessus de l’écran à l’ouverture (Discussion ouverte en bas) : affiché tout de suite, pour qu’aucun
    // message ne reste invisible si un recalcul de ScrollTrigger (barre Safari, clavier) rate le retour en arrière
    if (elBottom < -120) return gsap.set(partsOf(el), { opacity: 1, clearProps: 'transform,filter' })
    // déjà dans la zone de déclenchement (120px sous l’écran) : rejoint la cascade d’arrivée au lieu de partir sans délai
    if (top < bottom + 120) reveal(el, P.delayBase + (Math.max(0, top) / innerHeight) * P.delayRange)
    else below.push(el)
  })
  if (below.length) ScrollTrigger.batch(below, {
    start: P.scrollStart,
    once: true,
    onEnter: (batch) => batch.forEach((el, i) => reveal(el, i * P.stagger)),
  })
}
start()
