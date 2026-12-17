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

// Scroll fluide (Lenis, même réglage que Typocard + syncTouch pour le mobile)
const LENIS = { lerp: 0.1, wheelMultiplier: 1, smoothWheel: true, syncTouch: true, autoRaf: false }
const gallery = document.querySelector('.gallery') // Shots : la galerie a son propre scroll
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
// <body data-start="end"> (Discussion) : la page s’ouvre en bas, sur le dernier message
const startAtEnd = document.body.dataset.start === "end"
const startY = () => (startAtEnd ? document.documentElement.scrollHeight - innerHeight : 0)
window.scrollTo(0, startY())
if (!reduced) {
  const lenises = [new Lenis({ ...LENIS, prevent: (n) => n === gallery || n.classList.contains("map") })]
  if (gallery) lenises.push(new Lenis({ ...LENIS, wrapper: gallery, content: gallery }))
  lenises.forEach((l) => l.on('scroll', ScrollTrigger.update))
  gsap.ticker.add((t) => lenises.forEach((l) => l.raf(t * 1000)))
  gsap.ticker.lagSmoothing(0)
  window.lenis = lenises[0]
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
  const below = new Map()
  items.forEach((el) => {
    const scroller = el.closest('.gallery')
    const bottom = scroller ? Math.min(innerHeight, scroller.getBoundingClientRect().bottom) : innerHeight
    const { top, bottom: elBottom } = el.getBoundingClientRect()
    // au-dessus de l’écran à l’ouverture (Discussion ouverte en bas) : affiché tout de suite, pour qu’aucun
    // message ne reste invisible si un recalcul de ScrollTrigger (barre Safari, clavier) rate le retour en arrière
    if (elBottom < -120) return gsap.set(partsOf(el), { opacity: 1, clearProps: 'transform,filter' })
    // déjà dans la zone de déclenchement (120px sous l’écran) : rejoint la cascade d’arrivée au lieu de partir sans délai
    if (top < bottom + 120) reveal(el, P.delayBase + (Math.max(0, top) / innerHeight) * P.delayRange)
    else below.set(scroller, [...(below.get(scroller) || []), el])
  })
  below.forEach((els, scroller) => {
    ScrollTrigger.batch(els, {
      scroller: scroller || window,
      start: P.scrollStart,
      once: true,
      onEnter: (batch) => batch.forEach((el, i) => reveal(el, i * P.stagger)),
    })
  })
}
start()
