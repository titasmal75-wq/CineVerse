import { useEffect, useRef, useState, useCallback } from "react";
import "./Background.css";


const STAR_COUNT = 85;
const MAX_CONNECT_DIST = 120;
const MOUSE_INFLUENCE_RADIUS = 160;

export default function UniversalBackground() {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const mouseRef = useRef({ x: -1000, y: -1000, targetX: 0, targetY: 0 });
  const isIdleRef = useRef(true);
  const idleAngleRef = useRef(0);
  const starsRef = useRef([]);
  const shootingStarsRef = useRef([]);
  const [shockwaves, setShockwaves] = useState([]);


  const handleClick = useCallback((e) => {
    const wave = {
      id: Date.now() + Math.random(),
      x: `${e.clientX}px`,
      y: `${e.clientY}px`,
    };
    setShockwaves((prev) => [...prev.slice(-3), wave]);
    setTimeout(() => {
      setShockwaves((prev) => prev.filter((w) => w.id !== wave.id));
    }, 900);

  
    starsRef.current.forEach((star) => {
      const dx = star.x - e.clientX;
      const dy = star.y - e.clientY;
      const dist = Math.hypot(dx, dy);
      if (dist < 260 && dist > 0) {
        const force = (260 - dist) / 260;
        star.vx += (dx / dist) * force * 3.2;
        star.vy += (dy / dist) * force * 3.2;
      }
    });
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    // Initial mouse centered
    mouseRef.current.targetX = width * 0.5;
    mouseRef.current.targetY = height * 0.45;

    // Handle HiDPI screens
    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      initStars();
    };

    // Initialize stars (crisp diamond whites and soft silvers on pure black)
    const initStars = () => {
      const stars = [];
      for (let i = 0; i < STAR_COUNT; i++) {
        stars.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.4,
          vy: (Math.random() - 0.5) * 0.4,
          radius: Math.random() * 1.7 + 0.8,
          baseRadius: Math.random() * 1.7 + 0.8,
          alpha: Math.random() * 0.65 + 0.35,
          pulseSpeed: Math.random() * 0.02 + 0.008,
          pulseAngle: Math.random() * Math.PI * 2,
          color:
            Math.random() > 0.7
              ? "#ffffff" // pure diamond white
              : Math.random() > 0.45
                ? "#e2e8f0" // icy silver
                : Math.random() > 0.25
                  ? "#c084fc" // lavender star
                  : "#93c5fd", // subtle icy blue
        });
      }
      starsRef.current = stars;
    };

    initStars();

    // Spawn occasional shooting stars on pure black
    const spawnShootingStar = () => {
      if (Math.random() < 0.012 && shootingStarsRef.current.length < 2) {
        shootingStarsRef.current.push({
          x: Math.random() * width * 0.7,
          y: Math.random() * height * 0.35,
          length: Math.random() * 90 + 50,
          speed: Math.random() * 6 + 7,
          angle: Math.PI / 4 + (Math.random() - 0.5) * 0.2,
          alpha: 1,
          decay: Math.random() * 0.018 + 0.012,
        });
      }
    };

    // Track mouse move
    let idleTimer = null;
    const handlePointerMove = (e) => {
      isIdleRef.current = false;
      mouseRef.current.targetX = e.clientX;
      mouseRef.current.targetY = e.clientY;

      if (containerRef.current) {
        const xPct = ((e.clientX / width) * 100).toFixed(2);
        const yPct = ((e.clientY / height) * 100).toFixed(2);
        containerRef.current.style.setProperty("--mouse-x", `${xPct}%`);
        containerRef.current.style.setProperty("--mouse-y", `${yPct}%`);
      }

      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        isIdleRef.current = true;
      }, 4000);
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("click", handleClick, { passive: true });

    let animId = null;

    // Main Canvas Render Loop
    const render = () => {
      // Clear with pure black
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, width, height);

      // Smooth cursor lerp or idle floating orbit
      if (isIdleRef.current) {
        idleAngleRef.current += 0.008;
        mouseRef.current.targetX = width * 0.5 + Math.cos(idleAngleRef.current) * (width * 0.22);
        mouseRef.current.targetY = height * 0.45 + Math.sin(idleAngleRef.current * 0.7) * (height * 0.16);

        if (containerRef.current) {
          const xPct = ((mouseRef.current.targetX / width) * 100).toFixed(2);
          const yPct = ((mouseRef.current.targetY / height) * 100).toFixed(2);
          containerRef.current.style.setProperty("--mouse-x", `${xPct}%`);
          containerRef.current.style.setProperty("--mouse-y", `${yPct}%`);
        }
      }

      // Smooth follow
      mouseRef.current.x += (mouseRef.current.targetX - mouseRef.current.x) * 0.08;
      mouseRef.current.y += (mouseRef.current.targetY - mouseRef.current.y) * 0.08;
      const mx = mouseRef.current.x;
      const my = mouseRef.current.y;

      const stars = starsRef.current;

      // ── Draw Constellation Connection Lines ───────────────────────────
      ctx.lineWidth = 0.75;
      for (let i = 0; i < stars.length; i++) {
        for (let j = i + 1; j < stars.length; j++) {
          const dx = stars[i].x - stars[j].x;
          const dy = stars[i].y - stars[j].y;
          const dist = Math.hypot(dx, dy);

          if (dist < MAX_CONNECT_DIST) {
            const opacity = (1 - dist / MAX_CONNECT_DIST) * 0.24;
            ctx.strokeStyle = `rgba(192, 132, 252, ${opacity})`;
            ctx.beginPath();
            ctx.moveTo(stars[i].x, stars[i].y);
            ctx.lineTo(stars[j].x, stars[j].y);
            ctx.stroke();
          }
        }
      }

      // ── Update & Draw Stars ───────────────────────────────────────────
      for (let i = 0; i < stars.length; i++) {
        const star = stars[i];

        // Move
        star.x += star.vx;
        star.y += star.vy;

        // Bounce gently off bounds
        if (star.x < 0) { star.x = 0; star.vx *= -1; }
        if (star.x > width) { star.x = width; star.vx *= -1; }
        if (star.y < 0) { star.y = 0; star.vy *= -1; }
        if (star.y > height) { star.y = height; star.vy *= -1; }

        // Twinkle
        star.pulseAngle += star.pulseSpeed;
        const pulse = 0.7 + Math.sin(star.pulseAngle) * 0.3;

        // Mouse interaction
        const mdx = star.x - mx;
        const mdy = star.y - my;
        const mdist = Math.hypot(mdx, mdy);

        let activeGlow = false;
        if (mdist < MOUSE_INFLUENCE_RADIUS) {
          activeGlow = true;
          const connectAlpha = (1 - mdist / MOUSE_INFLUENCE_RADIUS) * 0.55;

          // Glowing laser connection to cursor
          ctx.strokeStyle = `rgba(255, 255, 255, ${connectAlpha})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(star.x, star.y);
          ctx.lineTo(mx, my);
          ctx.stroke();

          // Gentle magnetic drift
          const force = (MOUSE_INFLUENCE_RADIUS - mdist) / MOUSE_INFLUENCE_RADIUS;
          star.x += (mdx / mdist) * force * 1.1;
          star.y += (mdy / mdist) * force * 1.1;
        }

        // Draw star dot & halo
        const currentRadius = activeGlow ? star.baseRadius * 1.4 : star.baseRadius * pulse;
        const currentAlpha = activeGlow ? Math.min(1, star.alpha + 0.45) : star.alpha * pulse;

        ctx.save();
        ctx.globalAlpha = currentAlpha;
        ctx.fillStyle = star.color;
        ctx.shadowColor = star.color;
        ctx.shadowBlur = activeGlow ? 10 : 4;
        ctx.beginPath();
        ctx.arc(star.x, star.y, currentRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // ── Shooting Stars ────────────────────────────────────────────────
      spawnShootingStar();
      const shooting = shootingStarsRef.current;
      for (let i = shooting.length - 1; i >= 0; i--) {
        const s = shooting[i];
        s.x += Math.cos(s.angle) * s.speed;
        s.y += Math.sin(s.angle) * s.speed;
        s.alpha -= s.decay;

        if (s.alpha <= 0 || s.x > width || s.y > height) {
          shooting.splice(i, 1);
          continue;
        }

        const tailX = s.x - Math.cos(s.angle) * s.length;
        const tailY = s.y - Math.sin(s.angle) * s.length;

        const grad = ctx.createLinearGradient(tailX, tailY, s.x, s.y);
        grad.addColorStop(0, "rgba(255, 255, 255, 0)");
        grad.addColorStop(0.7, `rgba(192, 132, 252, ${s.alpha * 0.6})`);
        grad.addColorStop(1, `rgba(255, 255, 255, ${s.alpha})`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("click", handleClick);
      cancelAnimationFrame(animId);
      clearTimeout(idleTimer);
    };
  }, [handleClick]);

  return (
    <div
      ref={containerRef}
      className="universal-bg"
      aria-hidden="true"
      style={{
        "--mouse-x": "50%",
        "--mouse-y": "45%",
      }}
    >
      {/* 1. Deep Subtle Midnight Nebula Glow (soft depth on black) */}
      <div className="nebula-clouds">
        <div className="cloud-orb cloud-orb--1" />
        <div className="cloud-orb cloud-orb--2" />
        <div className="cloud-orb cloud-orb--3" />
        <div className="cloud-orb cloud-orb--4" />
      </div>

      {/* 2. Cyber Film Matrix Grid on Black */}
      <div className="nebula-grid" />

      {/* 3. Pure Black Stardust & Interactive Living Constellations */}
      <canvas ref={canvasRef} className="nebula-canvas" />

      {/* 4. Subtle Cursor Light Beam */}
      <div className="nebula-spotlight" />

      {/* 5. Click Shockwave Ripples */}
      {shockwaves.map((wave) => (
        <div
          key={wave.id}
          className="nebula-shockwave"
          style={{
            "--wave-x": wave.x,
            "--wave-y": wave.y,
          }}
        />
      ))}

      {/* 6. True OLED Black Border Vignette */}
      <div className="nebula-vignette" />
    </div>
  );
}
