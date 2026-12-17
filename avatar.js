// Photo de profil (enregistrée par la page Compte, clé sk8-compte) dans les ronds de C = moi.
// Chaque rond concerné porte data-avatar ; la lettre juste avant lui est masquée quand il y a une photo.
// La photo est lue à l'affichage, jamais recopiée. Utilisé par la home (aperçu) et la Discussion (chat.js).
window.sk8Avatar = (() => {
  const photo = () => {
    try { return JSON.parse(localStorage.getItem('sk8-compte'))?.photo || '' } catch { return '' }
  }
  function apply(ring, src) {
    let img = ring.querySelector('.avatar-c')
    ring.previousElementSibling?.classList.toggle('is-hidden', !!src) // la lettre
    if (!src) return img?.remove()
    if (!img) {
      img = Object.assign(document.createElement('img'), { className: 'avatar-c', alt: '' })
      ring.prepend(img) // sous le trait du rond
    }
    if (img.src !== src) img.src = src
  }
  const refresh = () => { const src = photo(); document.querySelectorAll('[data-avatar]').forEach((r) => apply(r, src)) }
  // à l'ouverture et au retour après un passage par Compte (bouton retour, cache de Safari), ou depuis un autre onglet
  addEventListener('pageshow', refresh)
  addEventListener('storage', (e) => e.key === 'sk8-compte' && refresh())
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && refresh())
  return { photo, apply, refresh }
})()
