import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react'

interface ShardLayer {
  points: string
  fill: string
  stroke?: string
  strokeWidth?: number
}

interface ShardDefinition {
  className: string
  clipPoints: string
  layers: ShardLayer[]
}

const SHARD_CLIP_POINTS = [
  '36,88 86,120 156,232 106,200',
  '256,42 256,96 176,222 176,166',
  '145,216 178,274 145,338 112,276',
  '248,200 248,292 198,334 198,242',
  '315,62 358,92 358,335 315,305 315,188 250,188 272,152 315,152',
]

function buildShardDefinitions(gradIds: readonly string[]): ShardDefinition[] {
  return [
    {
      className: 'vhtech-shard vhtech-shard-1',
      clipPoints: SHARD_CLIP_POINTS[0],
      layers: [
        { points: SHARD_CLIP_POINTS[0], fill: `url(#${gradIds[0]})`, stroke: 'rgba(224,242,254,0.85)', strokeWidth: 1.5 },
        { points: '36,88 86,120 82,128 45,104', fill: 'rgba(255,255,255,0.44)' },
        { points: '36,88 106,200 112,193 45,104', fill: 'rgba(4,8,16,0.46)' },
      ],
    },
    {
      className: 'vhtech-shard vhtech-shard-2',
      clipPoints: SHARD_CLIP_POINTS[1],
      layers: [
        { points: SHARD_CLIP_POINTS[1], fill: `url(#${gradIds[1]})`, stroke: 'rgba(233,213,255,0.85)', strokeWidth: 1.5 },
        { points: '256,42 176,166 185,168 247,56', fill: 'rgba(255,255,255,0.42)' },
        { points: '256,96 176,222 185,210 247,92', fill: 'rgba(0,245,212,0.32)' },
      ],
    },
    {
      className: 'vhtech-shard vhtech-shard-3',
      clipPoints: SHARD_CLIP_POINTS[2],
      layers: [
        { points: SHARD_CLIP_POINTS[2], fill: `url(#${gradIds[2]})`, stroke: 'rgba(224,242,254,0.8)', strokeWidth: 1.5 },
        { points: '145,216 178,274 166,274 145,233', fill: 'rgba(255,255,255,0.36)' },
        { points: '178,274 145,338 145,321 166,274', fill: 'rgba(251,146,60,0.40)' },
      ],
    },
    {
      className: 'vhtech-shard vhtech-shard-4',
      clipPoints: SHARD_CLIP_POINTS[3],
      layers: [
        { points: SHARD_CLIP_POINTS[3], fill: `url(#${gradIds[3]})`, stroke: 'rgba(245,208,254,0.82)', strokeWidth: 1.5 },
        { points: '248,200 198,242 206,247 240,218', fill: 'rgba(255,255,255,0.40)' },
        { points: '248,292 198,334 206,320 240,286', fill: 'rgba(0,245,212,0.38)' },
      ],
    },
    {
      className: 'vhtech-shard vhtech-shard-5',
      clipPoints: SHARD_CLIP_POINTS[4],
      layers: [
        { points: SHARD_CLIP_POINTS[4], fill: `url(#${gradIds[4]})`, stroke: 'rgba(224,242,254,0.88)', strokeWidth: 1.6 },
        { points: '315,62 358,92 348,98 323,80', fill: 'rgba(255,255,255,0.45)' },
        { points: '358,92 358,335 348,320 348,98', fill: 'rgba(251,146,60,0.42)' },
        { points: '272,152 315,152 323,160 278,160', fill: 'rgba(0,245,212,0.46)' },
      ],
    },
  ]
}

interface VhtechCrystalSvgProps {
  className?: string
  svgRef?: RefObject<SVGSVGElement | null>
  cursorLightRef?: RefObject<SVGRadialGradientElement | null>
  reflectionVisible?: boolean
  animateSheen?: boolean
  ariaLabel?: string
  ariaHidden?: boolean
}

/** Shared VHTECH 5-shard crystalline SVG emblem with optional animated sheen and cursor spotlight. */
export function VhtechCrystalSvg({
  className = 'vhtech-svg',
  svgRef,
  cursorLightRef,
  reflectionVisible = true,
  animateSheen = true,
  ariaLabel = 'VHTECH Crystalline Emblem',
  ariaHidden = false,
}: VhtechCrystalSvgProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const gradIds = [
    `vhtech-grad1-${uid}`,
    `vhtech-grad2-${uid}`,
    `vhtech-grad3-${uid}`,
    `vhtech-grad4-${uid}`,
    `vhtech-grad5-${uid}`,
  ]
  const sheenId = `vhtech-sheen-${uid}`
  const cursorId = `vhtech-cursor-${uid}`
  const clipId = `vhtech-clip-${uid}`
  const shards = buildShardDefinitions(gradIds)

  return (
    <svg
      ref={svgRef}
      className={className}
      viewBox="0 0 420 380"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role={ariaHidden ? undefined : 'img'}
      aria-label={ariaHidden ? undefined : ariaLabel}
      aria-hidden={ariaHidden || undefined}
    >
      <defs>
        <linearGradient id={gradIds[0]} x1="36" y1="88" x2="156" y2="232" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00f5d4" stopOpacity="0.92" />
          <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.52" />
          <stop offset="100%" stopColor="#a855f7" stopOpacity="0.86" />
        </linearGradient>

        <linearGradient id={gradIds[1]} x1="256" y1="42" x2="176" y2="222" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f0f9ff" stopOpacity="0.95" />
          <stop offset="48%" stopColor="#a855f7" stopOpacity="0.58" />
          <stop offset="100%" stopColor="#00f5d4" stopOpacity="0.88" />
        </linearGradient>

        <linearGradient id={gradIds[2]} x1="112" y1="216" x2="178" y2="338" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00f5d4" stopOpacity="0.82" />
          <stop offset="55%" stopColor="#818cf8" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#fb923c" stopOpacity="0.84" />
        </linearGradient>

        <linearGradient id={gradIds[3]} x1="198" y1="200" x2="248" y2="334" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e879f9" stopOpacity="0.88" />
          <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.50" />
          <stop offset="100%" stopColor="#00f5d4" stopOpacity="0.90" />
        </linearGradient>

        <linearGradient id={gradIds[4]} x1="250" y1="62" x2="358" y2="335" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.90" />
          <stop offset="38%" stopColor="#a855f7" stopOpacity="0.62" />
          <stop offset="74%" stopColor="#00f5d4" stopOpacity="0.52" />
          <stop offset="100%" stopColor="#fb923c" stopOpacity="0.90" />
        </linearGradient>

        {animateSheen && (
          <>
            <linearGradient id={sheenId} x1="-180" y1="0" x2="120" y2="320" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="42%" stopColor="#00f5d4" stopOpacity="0.22" />
              <stop offset="50%" stopColor="#ffffff" stopOpacity="0.72" />
              <stop offset="58%" stopColor="#e879f9" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              <animateTransform
                attributeName="gradientTransform"
                type="translate"
                from="-240 -30"
                to="560 50"
                dur="3.8s"
                repeatCount="indefinite"
              />
            </linearGradient>

            <radialGradient ref={cursorLightRef} id={cursorId} cx="50%" cy="50%" r="48%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.75" />
              <stop offset="32%" stopColor="#00f5d4" stopOpacity="0.30" />
              <stop offset="70%" stopColor="#a855f7" stopOpacity="0.10" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </radialGradient>

            <clipPath id={clipId}>
              {shards.map((shard, index) => (
                <polygon key={index} points={shard.clipPoints} />
              ))}
            </clipPath>
          </>
        )}
      </defs>

      {shards.map((shard, index) => (
        <g key={index} className={animateSheen ? shard.className : undefined}>
          {shard.layers.map((layer, layerIndex) => (
            <polygon
              key={layerIndex}
              points={layer.points}
              fill={layer.fill}
              stroke={layer.stroke}
              strokeWidth={layer.strokeWidth}
            />
          ))}
        </g>
      ))}

      {animateSheen && (
        <g
          clipPath={`url(#${clipId})`}
          pointerEvents="none"
          opacity={reflectionVisible ? 1 : 0}
          style={{ transition: 'opacity 0.6s ease 0.25s' }}
        >
          <rect x="0" y="0" width="420" height="380" fill={`url(#${sheenId})`} />
          <rect x="0" y="0" width="420" height="380" fill={`url(#${cursorId})`} opacity="0.85" />
        </g>
      )}
    </svg>
  )
}

interface StreakParticle {
  x: number
  y: number
  vx: number
  vy: number
  len: number
  width: number
  isCyan: boolean
  life: number
}

const RIFT_DURATION_MS = 1950
const WORDMARK_LETTERS = [
  { char: 'V', tone: 'vh' },
  { char: 'H', tone: 'vh' },
  { char: 'T', tone: 'tech' },
  { char: 'E', tone: 'tech' },
  { char: 'C', tone: 'tech' },
  { char: 'H', tone: 'tech' },
] as const

const getPrefersReducedMotion = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

/** Full VHTECH crystalline emblem with dimensional rift intro, 3D tilt, levitation, and shatter pulse. */
export function VhtechAnimatedLogo() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const emblemBoxRef = useRef<HTMLDivElement | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)
  const cursorLightRef = useRef<SVGRadialGradientElement | null>(null)

  const shatterTimerRef = useRef<number | null>(null)
  const levitateTimerRef = useRef<number | null>(null)
  const flareTimerRef = useRef<number | null>(null)
  const flareRafRef = useRef<number | null>(null)
  const isShatteredRef = useRef(false)

  const [prefersReducedMotion, setPrefersReducedMotion] = useState(getPrefersReducedMotion)
  const [assembled, setAssembled] = useState(getPrefersReducedMotion)
  const [wordmarkOn, setWordmarkOn] = useState(getPrefersReducedMotion)
  const [flareActive, setFlareActive] = useState(false)
  const [recoil, setRecoil] = useState(false)
  const [shattered, setShattered] = useState(false)
  const [levitate, setLevitate] = useState(false)
  const [reflectionVisible, setReflectionVisible] = useState(getPrefersReducedMotion)

  const clearInteractiveTimers = useCallback(() => {
    if (shatterTimerRef.current !== null) {
      window.clearTimeout(shatterTimerRef.current)
      shatterTimerRef.current = null
    }
    if (levitateTimerRef.current !== null) {
      window.clearTimeout(levitateTimerRef.current)
      levitateTimerRef.current = null
    }
    if (flareTimerRef.current !== null) {
      window.clearTimeout(flareTimerRef.current)
      flareTimerRef.current = null
    }
    if (flareRafRef.current !== null) {
      window.cancelAnimationFrame(flareRafRef.current)
      flareRafRef.current = null
    }
  }, [])

  const triggerFlare = useCallback((durationMs = 950) => {
    if (flareTimerRef.current !== null) {
      window.clearTimeout(flareTimerRef.current)
      flareTimerRef.current = null
    }
    if (flareRafRef.current !== null) {
      window.cancelAnimationFrame(flareRafRef.current)
      flareRafRef.current = null
    }
    setFlareActive(false)
    flareRafRef.current = window.requestAnimationFrame(() => {
      flareRafRef.current = null
      setFlareActive(true)
      flareTimerRef.current = window.setTimeout(() => {
        setFlareActive(false)
        flareTimerRef.current = null
      }, durationMs)
    })
  }, [])

  const triggerShatterPulse = useCallback(() => {
    if (!assembled || prefersReducedMotion) return
    if (shatterTimerRef.current !== null) {
      window.clearTimeout(shatterTimerRef.current)
      shatterTimerRef.current = null
    }
    if (levitateTimerRef.current !== null) {
      window.clearTimeout(levitateTimerRef.current)
      levitateTimerRef.current = null
    }
    isShatteredRef.current = true
    setLevitate(false)
    setShattered(true)
    shatterTimerRef.current = window.setTimeout(() => {
      isShatteredRef.current = false
      setShattered(false)
      shatterTimerRef.current = null
      triggerFlare(950)
      levitateTimerRef.current = window.setTimeout(() => {
        setLevitate(true)
        levitateTimerRef.current = null
      }, 1100)
    }, 420)
  }, [assembled, prefersReducedMotion, triggerFlare])

  useEffect(() => {
    const reducedQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const handleMotionPreferenceChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches)
      clearInteractiveTimers()
      isShatteredRef.current = false
      if (event.matches) {
        setAssembled(true)
        setWordmarkOn(true)
        setReflectionVisible(true)
        setLevitate(false)
        setFlareActive(false)
        setRecoil(false)
        setShattered(false)
      } else {
        setAssembled(false)
        setWordmarkOn(false)
        setReflectionVisible(false)
        setLevitate(false)
        setFlareActive(false)
        setRecoil(false)
        setShattered(false)
      }
    }
    reducedQuery?.addEventListener?.('change', handleMotionPreferenceChange)

    if (prefersReducedMotion) {
      return () => {
        reducedQuery?.removeEventListener?.('change', handleMotionPreferenceChange)
      }
    }

    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d') ?? null
    const timers: number[] = []
    let rafId = 0
    let disposed = false

    let viewportW = window.innerWidth
    let viewportH = window.innerHeight
    let streaks: StreakParticle[] = []
    let animRunning = false
    let riftStart = 0

    const getEmblemCenter = () => {
      const rect = emblemBoxRef.current?.getBoundingClientRect()
      if (rect && rect.width > 0 && rect.height > 0) {
        return {
          cx: rect.left + rect.width / 2,
          cy: rect.top + rect.height / 2,
        }
      }
      return { cx: viewportW * 0.5, cy: viewportH * 0.44 }
    }

    const resize = () => {
      if (!canvas || !ctx) return
      const dpr = Math.min(window.devicePixelRatio || 1, 3)
      const rect = canvas.getBoundingClientRect()
      viewportW = rect.width || window.innerWidth
      viewportH = rect.height || window.innerHeight
      canvas.width = Math.round(viewportW * dpr)
      canvas.height = Math.round(viewportH * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const spawnRiftStreaks = () => {
      const { cx, cy } = getEmblemCenter()
      streaks = []
      for (let i = 0; i < 42; i++) {
        const angle = -0.58 + (Math.random() - 0.5) * 2.2
        const speed = 5 + Math.random() * 14
        const len = 28 + Math.random() * 85
        streaks.push({
          x: cx + (Math.random() - 0.5) * 60,
          y: cy + (Math.random() - 0.5) * 60,
          vx: Math.cos(angle) * speed * (Math.random() > 0.5 ? 1 : -1),
          vy: Math.sin(angle) * speed * (Math.random() > 0.5 ? 1 : -1),
          len,
          width: 1.2 + Math.random() * 2.2,
          isCyan: i % 2 === 0,
          life: 1,
        })
      }
    }

    const drawRiftFrame = (now: number) => {
      if (disposed || !animRunning || !ctx) return
      const elapsed = now - riftStart
      const t = Math.min(1, elapsed / RIFT_DURATION_MS)
      ctx.clearRect(0, 0, viewportW, viewportH)

      const { cx, cy } = getEmblemCenter()

      // 1. Diagonal Dimensional Rift Slash
      const slashOpen = t < 0.25 ? t / 0.25 : Math.max(0, 1 - (t - 0.25) / 0.55)
      if (slashOpen > 0.005) {
        const halfLen = Math.min(viewportW, viewportH) * 0.44 * Math.min(1, t * 4.5)
        const angle = -0.52
        const dx = Math.cos(angle) * halfLen
        const dy = Math.sin(angle) * halfLen

        ctx.save()
        ctx.globalCompositeOperation = 'lighter'

        ctx.beginPath()
        ctx.moveTo(cx - dx, cy - dy)
        ctx.lineTo(cx + dx, cy + dy)
        ctx.strokeStyle = `rgba(168, 85, 247, ${(slashOpen * 0.65).toFixed(3)})`
        ctx.lineWidth = 18 * slashOpen
        ctx.lineCap = 'round'
        ctx.stroke()

        ctx.beginPath()
        ctx.moveTo(cx - dx * 0.92, cy - dy * 0.92)
        ctx.lineTo(cx + dx * 0.92, cy + dy * 0.92)
        ctx.strokeStyle = `rgba(0, 245, 212, ${(slashOpen * 0.9).toFixed(3)})`
        ctx.lineWidth = 7 * slashOpen
        ctx.lineCap = 'round'
        ctx.stroke()

        ctx.beginPath()
        ctx.moveTo(cx - dx * 0.85, cy - dy * 0.85)
        ctx.lineTo(cx + dx * 0.85, cy + dy * 0.85)
        ctx.strokeStyle = `rgba(255, 255, 255, ${slashOpen.toFixed(3)})`
        ctx.lineWidth = 2.4 * slashOpen
        ctx.lineCap = 'round'
        ctx.stroke()

        ctx.restore()
      }

      // 2. Implosion Shockwave Ring
      if (t > 0.34 && t < 0.88) {
        const ringP = (t - 0.34) / 0.54
        const easeOut = 1 - Math.pow(1 - ringP, 3)
        const radius = 30 + easeOut * Math.min(viewportW, viewportH) * 0.42
        const ringAlpha = (1 - ringP) * 0.55

        ctx.save()
        ctx.beginPath()
        ctx.arc(cx, cy, radius, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(0, 245, 212, ${ringAlpha.toFixed(3)})`
        ctx.lineWidth = 2.5 * (1 - ringP)
        ctx.stroke()
        ctx.restore()
      }

      // 3. Hyperspace Light Streaks
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      for (const s of streaks) {
        s.x += s.vx
        s.y += s.vy
        s.vx *= 0.95
        s.vy *= 0.95
        s.life = Math.max(0, 1 - t * 1.18)

        if (s.life > 0.01) {
          const mag = Math.hypot(s.vx, s.vy) || 1
          const nx = s.vx / mag
          const ny = s.vy / mag

          ctx.beginPath()
          ctx.moveTo(s.x, s.y)
          ctx.lineTo(s.x - nx * s.len * s.life, s.y - ny * s.len * s.life)
          ctx.strokeStyle = s.isCyan
            ? `rgba(0, 245, 212, ${(s.life * 0.85).toFixed(3)})`
            : `rgba(168, 85, 247, ${(s.life * 0.85).toFixed(3)})`
          ctx.lineWidth = s.width * s.life
          ctx.lineCap = 'round'
          ctx.stroke()
        }
      }
      ctx.restore()

      if (t < 1) {
        rafId = window.requestAnimationFrame(drawRiftFrame)
      } else {
        ctx.clearRect(0, 0, viewportW, viewportH)
        animRunning = false
      }
    }

    resize()

    if (ctx) {
      spawnRiftStreaks()
      riftStart = performance.now()
      animRunning = true
      rafId = window.requestAnimationFrame(drawRiftFrame)
    }

    timers.push(window.setTimeout(() => {
      if (!disposed) setAssembled(true)
    }, 320))

    timers.push(window.setTimeout(() => {
      if (!disposed) {
        setRecoil(true)
        triggerFlare(950)
        setReflectionVisible(true)
      }
    }, 860))

    timers.push(window.setTimeout(() => {
      if (!disposed) setWordmarkOn(true)
    }, 1050))

    timers.push(window.setTimeout(() => {
      if (!disposed) {
        setRecoil(false)
        if (!isShatteredRef.current && levitateTimerRef.current === null) {
          setLevitate(true)
        }
      }
    }, 1650))

    const periodicFlareId = window.setInterval(() => {
      if (!disposed && !isShatteredRef.current) {
        triggerFlare(950)
      }
    }, 14000)

    const handlePointerMove = (e: PointerEvent) => {
      const emblemBox = emblemBoxRef.current
      if (emblemBox && viewportW > 0 && viewportH > 0) {
        const normX = (e.clientX / viewportW) * 2 - 1
        const normY = (e.clientY / viewportH) * 2 - 1
        emblemBox.style.transform = `rotateX(${(-normY * 11).toFixed(2)}deg) rotateY(${(normX * 13).toFixed(2)}deg)`
      }

      const svgEl = svgRef.current
      const cursorLight = cursorLightRef.current
      if (svgEl && cursorLight) {
        const rect = svgEl.getBoundingClientRect()
        if (rect.width > 0 && rect.height > 0) {
          const cx = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100))
          const cy = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100))
          cursorLight.setAttribute('cx', `${cx.toFixed(1)}%`)
          cursorLight.setAttribute('cy', `${cy.toFixed(1)}%`)
        }
      }
    }

    const resetTilt = () => {
      if (emblemBoxRef.current) {
        emblemBoxRef.current.style.transform = 'rotateX(0deg) rotateY(0deg)'
      }
    }

    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', resetTilt)
    window.addEventListener('blur', resetTilt)

    return () => {
      disposed = true
      animRunning = false
      isShatteredRef.current = false
      if (rafId) window.cancelAnimationFrame(rafId)
      timers.forEach(id => window.clearTimeout(id))
      window.clearInterval(periodicFlareId)
      clearInteractiveTimers()
      reducedQuery?.removeEventListener?.('change', handleMotionPreferenceChange)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', handlePointerMove)
      document.documentElement.removeEventListener('pointerleave', resetTilt)
      window.removeEventListener('blur', resetTilt)
      if (ctx) {
        ctx.clearRect(0, 0, viewportW, viewportH)
      }
    }
  }, [clearInteractiveTimers, prefersReducedMotion, triggerFlare])

  const handleEmblemKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      triggerShatterPulse()
    }
  }

  const stageClasses = [
    'vhtech-stage',
    assembled ? 'assembled' : '',
    wordmarkOn ? 'wordmark-on' : '',
    flareActive ? 'flare-active' : '',
    recoil ? 'recoil' : '',
    shattered ? 'shattered' : '',
    levitate ? 'mode-levitate' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <>
      <canvas ref={canvasRef} className="vhtech-rift-canvas" aria-hidden="true" />
      <div className={stageClasses}>
        <div
          ref={emblemBoxRef}
          className="vhtech-emblem-box"
          role="button"
          tabIndex={0}
          aria-label="VHTECH animated emblem — click to pulse shards"
          title="Click to pulse crystal shards"
          onClick={triggerShatterPulse}
          onKeyDown={handleEmblemKeyDown}
        >
          <div className="vhtech-prism-aura" aria-hidden="true" />
          <div className="vhtech-anamorphic-flare" aria-hidden="true" />
          <VhtechCrystalSvg
            svgRef={svgRef}
            cursorLightRef={cursorLightRef}
            reflectionVisible={reflectionVisible}
            animateSheen={!prefersReducedMotion}
          />
        </div>

        <div className="vhtech-wordmark-wrap">
          <div className="vhtech-wordmark" aria-label="VHTECH">
            {WORDMARK_LETTERS.map((item, idx) => (
              <span
                key={idx}
                className={`vhtech-letter ${item.tone === 'vh' ? 'vhtech-letter-vh' : 'vhtech-letter-tech'}`}
              >
                {item.char}
              </span>
            ))}
          </div>
          <div className="vhtech-sub-hint">WELCOME TO VHTECH WORLD</div>
        </div>
      </div>
    </>
  )
}
