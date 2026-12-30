/**
 * ============================================================================
 * SFS CIRCUIT FLOW - Animated Background for SmartFlow Systems
 * ============================================================================
 * Gold particle-network canvas with twinkling sparkles, matched to the
 * SmartFlowSite moving circuit background (sfs-kit/sfs-bg.js CONFIG):
 *   - gold rgb(244, 194, 13) nodes drifting slowly, lines between nodes
 *     closer than 160px fading from alpha 0.14 at zero distance to 0
 *   - ~60 static sparkles twinkling on a sine pulse, peak alpha 0.45
 *   - rendered at full strength (no CSS opacity dimming)
 *   - pauses when the tab is hidden
 *
 * INSTALLATION:
 * 1. Add to HTML: <canvas id="circuit-canvas"></canvas>
 * 2. Link CSS theme: <link rel="stylesheet" href="sfs-complete-theme.css">
 * 3. Initialize: <script src="sfs-circuit-flow.js"></script>
 *
 * OR call manually: initSFSCircuitFlow()
 *
 * Version: 2.1
 * ============================================================================
 */

function initSFSCircuitFlow() {
  // Idempotent: if already running, return the existing cleanup handle so
  // multiple callers (auto-init + React component) don't spawn duplicate
  // animation loops or listeners.
  if (typeof window !== 'undefined' && window.__sfsCircuitCleanup) {
    return window.__sfsCircuitCleanup
  }

  const canvas = document.getElementById('circuit-canvas')
  if (!canvas) {
    console.warn('SFS Circuit Flow: Canvas element #circuit-canvas not found')
    return null
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    console.error('SFS Circuit Flow: Unable to get 2D context')
    return null
  }

  /* ---------- CONFIG (matched to SmartFlowSite sfs-bg.js) ---------- */
  const CONFIG = {
    nodeCount: 45, // number of drifting nodes
    connectionDistance: 160, // max px distance for lines
    nodeSpeed: 0.28, // max drift speed (each node: 0.4x–1x of this)
    nodeRadius: 2.2, // dot size (px)
    goldAlpha: 0.14, // base opacity for lines
    sparkleCount: 60, // static twinkling stars
    sparkleMaxRadius: 1.6, // max sparkle size (px)
    sparkleSpeed: 0.008, // twinkle pulsation speed
    mobileBreakpoint: 768, // px — halve nodes/sparkles below this
  }
  /* ----------------------------------------------------------------- */

  const connectionDistanceSq = CONFIG.connectionDistance * CONFIG.connectionDistance

  let animationId = null
  let running = false
  let nodes = []
  let sparkles = []

  const rand = (min, max) => min + Math.random() * (max - min)

  // Set canvas size
  const resize = () => {
    canvas.width = window.innerWidth
    canvas.height = window.innerHeight
  }

  // (Re)build nodes: count is halved below the mobile breakpoint
  function buildNodes() {
    const count = canvas.width < CONFIG.mobileBreakpoint
      ? Math.ceil(CONFIG.nodeCount / 2)
      : CONFIG.nodeCount
    nodes = []
    for (let i = 0; i < count; i++) {
      const angle = rand(0, Math.PI * 2)
      const speed = rand(CONFIG.nodeSpeed * 0.4, CONFIG.nodeSpeed)
      nodes.push({
        x: rand(0, canvas.width),
        y: rand(0, canvas.height),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
      })
    }
  }

  // (Re)build sparkles: static dots that twinkle via a sine pulse
  function buildSparkles() {
    const count = canvas.width < CONFIG.mobileBreakpoint
      ? Math.ceil(CONFIG.sparkleCount / 2)
      : CONFIG.sparkleCount
    sparkles = []
    for (let i = 0; i < count; i++) {
      sparkles.push({
        x: rand(0, canvas.width),
        y: rand(0, canvas.height),
        r: rand(0.3, CONFIG.sparkleMaxRadius),
        phase: rand(0, Math.PI * 2),
        speed: rand(CONFIG.sparkleSpeed * 0.5, CONFIG.sparkleSpeed * 1.5),
      })
    }
  }

  let resizeTimer = null
  const handleResize = () => {
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(() => {
      resize()
      buildNodes()
      buildSparkles()
    }, 120)
  }

  // Pause animation when tab is hidden (saves CPU/battery)
  const handleVisibilityChange = () => {
    if (document.hidden) {
      running = false
      if (animationId) {
        cancelAnimationFrame(animationId)
        animationId = null
      }
    } else if (!running) {
      running = true
      animate()
    }
  }

  // Animation loop
  function animate() {
    if (!ctx || !canvas || !running) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // Twinkle sparkles
    for (let i = 0; i < sparkles.length; i++) {
      const s = sparkles[i]
      s.phase += s.speed
      const brightness = 0.5 + 0.5 * Math.sin(s.phase)
      ctx.beginPath()
      ctx.arc(s.x, s.y, s.r * brightness, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(244, 194, 13, ${brightness * 0.45})`
      ctx.fill()
    }

    // Update and draw nodes
    nodes.forEach((node, i) => {
      // Move node
      node.x += node.vx
      node.y += node.vy

      // Bounce off edges
      if (node.x < 0 || node.x > canvas.width) node.vx *= -1
      if (node.y < 0 || node.y > canvas.height) node.vy *= -1

      // Draw connections - OPTIMIZED: Use squared distance to avoid Math.sqrt()
      for (let j = i + 1; j < nodes.length; j++) {
        const other = nodes[j]
        const dx = other.x - node.x
        const dy = other.y - node.y
        const distanceSq = dx * dx + dy * dy

        if (distanceSq < connectionDistanceSq) {
          // Only calculate sqrt when needed for opacity
          const distance = Math.sqrt(distanceSq)
          const opacity = (1 - distance / CONFIG.connectionDistance) * CONFIG.goldAlpha
          ctx.strokeStyle = `rgba(244, 194, 13, ${opacity})`
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.moveTo(node.x, node.y)
          ctx.lineTo(other.x, other.y)
          ctx.stroke()
        }
      }

      // Draw node (fill alpha ≈ 0.31, as in sfs-bg.js: goldAlpha * 2.2)
      ctx.fillStyle = `rgba(244, 194, 13, ${CONFIG.goldAlpha * 2.2})`
      ctx.beginPath()
      ctx.arc(node.x, node.y, CONFIG.nodeRadius, 0, Math.PI * 2)
      ctx.fill()
    })

    animationId = requestAnimationFrame(animate)
  }

  resize()
  buildNodes()
  buildSparkles()
  running = true
  animate()

  window.addEventListener('resize', handleResize)
  document.addEventListener('visibilitychange', handleVisibilityChange)

  // Cleanup function to stop animation and remove listeners
  const cleanup = () => {
    running = false
    if (animationId) {
      cancelAnimationFrame(animationId)
      animationId = null
    }
    if (resizeTimer) {
      clearTimeout(resizeTimer)
      resizeTimer = null
    }
    window.removeEventListener('resize', handleResize)
    document.removeEventListener('visibilitychange', handleVisibilityChange)
    if (typeof window !== 'undefined' && window.__sfsCircuitCleanup === cleanup) {
      window.__sfsCircuitCleanup = null
    }
  }

  if (typeof window !== 'undefined') {
    window.__sfsCircuitCleanup = cleanup
  }

  return cleanup
}

// Expose the init function explicitly: App.tsx calls
// window.initSFSCircuitFlow() once this script has loaded. A top-level
// function declaration only creates that global implicitly (and only in
// a classic script), so assign it to make the contract always hold.
if (typeof window !== 'undefined') {
  window.initSFSCircuitFlow = initSFSCircuitFlow
}

// Auto-initialize on DOM ready. If the React-rendered canvas is not in
// the DOM yet, watch for it and initialise as soon as it appears —
// checking once and giving up left the background dead whenever this
// script happened to run before the canvas was rendered.
function autoInitSFSCircuitFlow() {
  if (document.getElementById('circuit-canvas')) {
    initSFSCircuitFlow()
    return
  }
  if (typeof MutationObserver === 'undefined' || !document.body) {
    return
  }
  const observer = new MutationObserver(() => {
    if (document.getElementById('circuit-canvas')) {
      observer.disconnect()
      initSFSCircuitFlow()
    }
  })
  observer.observe(document.body, { childList: true, subtree: true })
  // Don't watch forever if the canvas never appears.
  setTimeout(() => observer.disconnect(), 10000)
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', autoInitSFSCircuitFlow)
} else {
  // DOM already loaded
  autoInitSFSCircuitFlow()
}

// Export for module environments
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { initSFSCircuitFlow }
}
