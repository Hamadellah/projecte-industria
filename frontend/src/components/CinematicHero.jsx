import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronDown } from 'lucide-react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { scenes } from '../data/scenes'
import { HERO_SEQUENCE, pickVariant } from '../data/heroSequence'
import { createFrameStore } from '../utils/frameSequence'

gsap.registerPlugin(ScrollTrigger)

const clamp = (v, min, max) => Math.max(min, Math.min(max, v))

// Slow start, detailed middle, and a hold on the final frame.
function progressToFrame(p) {
  const t = clamp(p / (1 - HERO_SEQUENCE.endHold), 0, 1)
  const eased = 0.7 * t + 0.3 * (0.5 - 0.5 * Math.cos(Math.PI * t))
  return eased * (HERO_SEQUENCE.frameCount - 1)
}

export default function CinematicHero() {
  const sectionRef = useRef(null)
  const canvasRef = useRef(null)
  const panelsRef = useRef([])
  const [active, setActive] = useState(0)

  useEffect(() => {
    if (!scenes.length) return

    const section = sectionRef.current
    const canvas = canvasRef.current
    const panels = panelsRef.current.filter(Boolean)

    if (!section || !canvas || !panels.length) return

    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const lastIndex = HERO_SEQUENCE.frameCount - 1

    let store = null
    let variant = null
    let targetProgress = 0
    let shownProgress = 0
    let lastKey = ''
    let lastTime = performance.now()
    let width = 0
    let height = 0

    const rebuildStore = (nextVariant) => {
      store?.dispose()
      variant = nextVariant
      store = createFrameStore(
        variant,
        HERO_SEQUENCE.variants[variant],
        () => {
          lastKey = ''
        }
      )
      store.setCenter(Math.round(progressToFrame(shownProgress)))
      store.start()
      lastKey = ''
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = Math.round(rect.width * dpr)
      height = Math.round(rect.height * dpr)
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      const next = pickVariant(width, height)
      if (next !== variant) rebuildStore(next)
      lastKey = ''
    }

    const paint = (img, zoom, parallax, focalX) => {
      const iw = img.naturalWidth
      const ih = img.naturalHeight
      const scale = Math.max(width / iw, height / ih)
      const sw = width / scale / zoom
      const sh = height / scale / zoom
      const sx = clamp((iw - sw) * focalX, 0, iw - sw)
      const sy = clamp((ih - sh) * (0.5 + parallax), 0, ih - sh)
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height)
    }

    const render = () => {
      const now = performance.now()
      const dt = Math.min(0.1, (now - lastTime) / 1000)
      lastTime = now

      if (!store || !width) return

      const diff = targetProgress - shownProgress
      if (reduceMotion || Math.abs(diff) < 0.00002) {
        shownProgress = targetProgress
      } else {
        shownProgress += diff * (1 - Math.exp(-HERO_SEQUENCE.smoothing * dt))
      }

      const position = clamp(progressToFrame(shownProgress), 0, lastIndex)
      store.setCenter(Math.round(position))

      const key = `${variant}|${width}x${height}|${position.toFixed(3)}|${store.get(Math.floor(position)) ? 1 : 0}${store.get(Math.ceil(position)) ? 1 : 0}`
      if (key === lastKey) return

      const base = Math.floor(position)
      const blend = position - base
      const first = store.get(base) || store.nearest(position)?.img
      if (!first) return
      lastKey = key

      const { zoom } = HERO_SEQUENCE
      const z = zoom.from + (zoom.to - zoom.from) * shownProgress
      const parallax = (shownProgress - 0.5) * 0.1
      const focalX = 0.5

      ctx.globalAlpha = 1
      paint(first, z, parallax, focalX)

      if (blend > 0.003) {
        const next = store.get(base + 1)
        if (next && next !== first) {
          ctx.globalAlpha = blend
          paint(next, z, parallax, focalX)
          ctx.globalAlpha = 1
        }
      }
    }

    const mobileQuery = window.matchMedia('(max-width: 768px)')

    const context = gsap.context(() => {
      const duration = Math.max(1, scenes.length - 1)

      gsap.set(panels, { autoAlpha: 0, y: 30 })
      gsap.set(panels[0], { autoAlpha: 1, y: 0 })

      const timeline = gsap.timeline({
        scrollTrigger: {
          id: 'industria-hero',
          trigger: section,
          pin: '.cine-stage',
          start: 'top top',
          end: () => {
            const vh = mobileQuery.matches
              ? HERO_SEQUENCE.scrollVh.mobile
              : HERO_SEQUENCE.scrollVh.desktop
            return `+=${Math.round((window.innerHeight * vh) / 100)}`
          },
          scrub: 0.7,
          anticipatePin: 1,
          invalidateOnRefresh: true,

          onUpdate: (self) => {
            targetProgress = self.progress
            const sceneIndex = Math.min(
              scenes.length - 1,
              Math.round(self.progress * (scenes.length - 1))
            )
            setActive((current) => (current === sceneIndex ? current : sceneIndex))
          },
          onRefresh: (self) => {
            targetProgress = self.progress
            shownProgress = self.progress
            lastKey = ''
          },
        },
      })

      // Keeps the timeline length equal to the scene count.
      timeline.to({}, { duration, ease: 'none' }, 0)

      scenes.forEach((scene, index) => {
        if (index === 0) return
        const position = (index / scenes.length) * duration

        timeline.to(
          panels[index - 1],
          { autoAlpha: 0, y: -25, duration: 0.22, ease: 'power1.in' },
          position - 0.15
        )
        timeline.fromTo(
          panels[index],
          { autoAlpha: 0, y: 25 },
          { autoAlpha: 1, y: 0, duration: 0.32, ease: 'power2.out' },
          position
        )
      })
    }, section)

    const resizeObserver = new ResizeObserver(() => {
      resize()
      ScrollTrigger.refresh()
    })
    resizeObserver.observe(canvas)
    resize()

    gsap.ticker.add(render)

    return () => {
      gsap.ticker.remove(render)
      resizeObserver.disconnect()
      context.revert()
      store?.dispose()
    }
  }, [])

  // Navigate to a scene
  const goToScene = (index) => {
    const trigger = ScrollTrigger.getById('industria-hero')

    if (!trigger) return

    const progress = index / Math.max(1, scenes.length - 1)

    window.scrollTo({
      top: trigger.start + progress * (trigger.end - trigger.start),
      behavior: 'smooth',
    })
  }

  return (
    <section
      ref={sectionRef}
      className="cine-section"
      aria-label="Présentation INDUSTRIA"
    >
      <div className="cine-stage">

        {/* Canvas image sequence */}
        <div className="cine-images">
          <canvas
            ref={canvasRef}
            className="cine-canvas"
            role="img"
            aria-label="Machine de forage INDUSTRIA"
          />
        </div>

        <div className="cine-vignette" />

        {/* Content */}
        <div className="cine-content">

          <div className="cine-topline">
            <span className="cine-line" />
            <span>INDUSTRIA — EXPERTISE EN FORAGE</span>
          </div>

          {scenes.map((scene, index) => (
            <div
              key={scene.id}
              ref={(element) => {
                panelsRef.current[index] = element
              }}
              className={`cine-panel ${index === 0 ? 'is-first' : ''}`}
            >
              <span className="cine-kicker">
                0{index + 1} / 0{scenes.length}
              </span>

              {index === 0 ? (
                <h1 className="display hero-title">
                  {scene.title}
                </h1>
              ) : (
                <h2 className="display scene-title">
                  {scene.title}
                </h2>
              )}

              <p>{scene.text}</p>

              {scene.cta && (
                <Link to="/catalogue" className="btn-volt cine-cta">
                  {scene.cta}
                  <ArrowRight size={20} aria-hidden="true" />
                </Link>
              )}
            </div>
          ))}
        </div>

        {/* Progress navigation */}
        <div className="cine-progress">
          {scenes.map((scene, index) => (
            <button
              key={scene.id}
              type="button"
              className={`cine-dot ${active === index ? 'on' : ''}`}
              onClick={() => goToScene(index)}
              aria-label={`Aller à la scène ${index + 1}`}
              aria-current={active === index ? 'step' : undefined}
            />
          ))}
        </div>

        {/* Scroll hint */}
        <div className="scroll-hint">
          <span>SCROLL POUR EXPLORER</span>
          <ChevronDown size={18} />
        </div>

        {/* Counter */}
        <div className="cine-counter">
          <span>{String(active + 1).padStart(2, '0')}</span>
          <span className="cine-counter-divider" />
          <span>{String(scenes.length).padStart(2, '0')}</span>
        </div>

      </div>
    </section>
  )
}
