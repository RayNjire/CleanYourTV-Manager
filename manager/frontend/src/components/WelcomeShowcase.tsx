import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { gsap } from 'gsap';
import { Icon } from './Icons';

const SETUP_EXAMPLES = [
  { name: 'Ambient Glass', image: '/examples/ambient-glass.jpg', wallpaper: '/wallpapers/themes/ambient-glass/wallpapers/06-alpine-waterscape.jpg' },
  { name: 'Ridgelines', image: '/examples/ridgelines.jpg', wallpaper: '/examples/ridgelines-wallpaper.jpg' },
  { name: 'Scenes', image: '/examples/scenes.jpg', wallpaper: '/wallpapers/themes/scenes/wallpapers/01-dusk-peaks.jpg' },
  { name: 'Twilight', image: '/examples/twilight.jpg', wallpaper: '/examples/twilight-wallpaper.jpg' },
  { name: 'Midnight Glass', image: '/examples/midnight-glass.jpg', wallpaper: '/wallpapers/themes/midnight-glass/wallpapers/01-midnight-cinema.jpg' },
  { name: 'Stockholm', image: '/examples/stockholm.jpg', wallpaper: '/wallpapers/themes/stockholm/wallpapers/04-bla-timmen.jpg' },
];
const HOVER_SCALE = 1.65;

export function WelcomeShowcase({ active, children }: { active: boolean; children: ReactNode }) {
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 1000px)').matches);
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [visible, setVisible] = useState(() => !document.hidden);
  const [featured, setFeatured] = useState(mobile ? 3 : 0);
  const [hovered, setHovered] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [cooldown, setCooldown] = useState(false);
  const [touching, setTouching] = useState(false);
  const scene = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLElement | null)[]>([]);
  const scales = useRef<(HTMLDivElement | null)[]>([]);
  const baseScales = useRef<number[]>([]);
  const highlighted = hovered ?? focused;
  const backdrop = highlighted ?? featured;
  const highlightedRef = useRef<number | null>(null);
  const orbit = useRef<gsap.core.Tween | null>(null);
  const angle = useRef({ value: -Math.PI / 2 });
  const featuredRef = useRef(featured);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const stopped = paused || cooldown || touching || highlighted !== null || reduced || !active || !visible;

  function show(index: number) { featuredRef.current = index; setFeatured(index); }
  function delayResume() {
    clearTimeout(resumeTimer.current);
    setCooldown(true);
    resumeTimer.current = setTimeout(() => setCooldown(false), 1000);
  }
  function change(direction: number) {
    show((featuredRef.current + direction + SETUP_EXAMPLES.length) % SETUP_EXAMPLES.length);
    delayResume();
  }

  useEffect(() => {
    const small = matchMedia('(max-width: 1000px)');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { setMobile(small.matches); setReduced(motion.matches); };
    const visibility = () => setVisible(!document.hidden);
    small.addEventListener('change', update);
    motion.addEventListener('change', update);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      small.removeEventListener('change', update);
      motion.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', visibility);
      clearTimeout(resumeTimer.current);
    };
  }, []);

  useLayoutEffect(() => {
    if (mobile || !active || !scene.current) return;
    const element = scene.current;
    function draw() {
      // Leave enough edge room for the enlarged image without shifting it on hover.
      const edgeRoom = (cards.current[0]?.offsetWidth ?? 225) * HOVER_SCALE / 2 + 16;
      const radiusX = Math.max(0, element.clientWidth / 2 - edgeRoom);
      const radiusY = element.clientHeight / 2 - 122;
      let top = 0;
      let topY = Infinity;
      cards.current.forEach((card, index) => {
        const phase = angle.current.value + index * Math.PI * 2 / SETUP_EXAMPLES.length;
        const cosine = Math.cos(phase);
        const sine = Math.sin(phase);
        const x = cosine / Math.sqrt(.32 + .68 * cosine * cosine) * radiusX;
        const y = sine * radiusY;
        gsap.set(card, { x, y, xPercent: -50, yPercent: -50 });
        // Scale follows distance from twelve o'clock continuously, rather than switching classes.
        const distance = Math.acos(Math.max(-1, Math.min(1, -sine)));
        const proximity = Math.max(0, 1 - distance / (Math.PI / 3));
        const eased = proximity * proximity * (3 - 2 * proximity);
        baseScales.current[index] = 1 + .48 * eased;
        if (scales.current[index] && highlightedRef.current !== index) {
          gsap.set(scales.current[index], { scale: baseScales.current[index] });
        }
        if (y < topY) { topY = y; top = index; }
      });
      if (featuredRef.current !== top) show(top);
    }
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    orbit.current = gsap.to(angle.current, {
      value: angle.current.value - Math.PI * 2, duration: 108,
      ease: 'none', repeat: -1, paused: true, onUpdate: draw,
    });
    return () => { observer.disconnect(); orbit.current?.kill(); orbit.current = null; };
  }, [mobile, active]);

  useLayoutEffect(() => {
    highlightedRef.current = highlighted;
    if (mobile) return;
    const nodes = scales.current.filter((node) => node !== null);
    scales.current.forEach((node, index) => {
      if (node) gsap.to(node, {
        scale: highlighted === index ? HOVER_SCALE : baseScales.current[index] ?? 1,
        duration: reduced ? 0 : .55, ease: 'power2.out', overwrite: true,
      });
    });
    return () => { gsap.killTweensOf(nodes); };
  }, [highlighted, mobile, reduced]);

  useEffect(() => {
    if (!mobile) { if (stopped) orbit.current?.pause(); else orbit.current?.play(); return; }
    if (stopped) return;
    const timer = setInterval(() => show((featuredRef.current + 1) % SETUP_EXAMPLES.length), 8000);
    return () => clearInterval(timer);
  }, [mobile, stopped, active]);

  return <div className={'welcome-showcase' + (mobile ? ' welcome-showcase--mobile' : '')}
    onPointerDown={(event) => {
      if (!mobile || (event.target as HTMLElement).closest('button,a,input,select,textarea')) return;
      touchStart.current = { x: event.clientX, y: event.clientY };
      setTouching(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerUp={(event) => {
      if (!touchStart.current) return;
      const dx = event.clientX - touchStart.current.x;
      const dy = event.clientY - touchStart.current.y;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) change(dx < 0 ? 1 : -1);
      touchStart.current = null;
      setTouching(false);
      delayResume();
    }}
    onPointerCancel={() => { touchStart.current = null; setTouching(false); delayResume(); }}>
    <div className="welcome-backdrops" aria-hidden="true">{SETUP_EXAMPLES.map((example, index) =>
      <img key={example.name} src={example.wallpaper} alt="" className={backdrop === index ? 'is-featured' : ''}/>
    )}</div>
    {!mobile && <div ref={scene} className="welcome-orbit" role="region" aria-label="Finished TV examples">
      {SETUP_EXAMPLES.map((example, index) => <figure key={example.name}
        ref={(element) => { cards.current[index] = element; }}
        className={'setup-example' + (featured === index ? ' is-featured' : '') + (highlighted === index ? ' is-expanded' : '')}
        tabIndex={0}
        onPointerEnter={(event) => { if (event.pointerType === 'mouse') { clearTimeout(resumeTimer.current); setHovered(index); } }}
        onPointerLeave={() => { setHovered(null); delayResume(); }}
        onFocus={() => { clearTimeout(resumeTimer.current); setFocused(index); }}
        onBlur={() => { setFocused(null); delayResume(); }}>
        <div className="setup-example-image" ref={(element) => { scales.current[index] = element; }}>
          <img src={example.image} alt={example.name + ' theme shown on an existing CleanYourTV setup'} width="1280" height="720" draggable={false}/>
        </div>
        <figcaption>Example setup · {example.name}</figcaption>
      </figure>)}
    </div>}
    {children}
    {mobile && <div className="carousel-navigation" aria-label="Wallpaper carousel">
      <button type="button" onClick={() => change(-1)} aria-label="Previous theme"><Icon name="chevronLeft" size={30}/></button>
      <button type="button" onClick={() => change(1)} aria-label="Next theme"><Icon name="chevronRight" size={30}/></button>
    </div>}
    <div className="showcase-controls">
      {mobile && <><div className="carousel-dots" aria-label="Choose a theme">{SETUP_EXAMPLES.map((example, index) =>
        <button type="button" key={example.name} aria-label={'Show ' + example.name} aria-pressed={featured === index} onClick={() => { show(index); delayResume(); }}/>
      )}</div><span className="carousel-theme-name" title={SETUP_EXAMPLES[featured].name}>{SETUP_EXAMPLES[featured].name}</span></>}
      <button type="button" className="button motion-toggle" disabled={reduced}
        aria-label={reduced ? 'Reduced motion enabled' : paused ? 'Resume motion' : 'Pause motion'}
        onClick={() => setPaused(!paused)}>
        {mobile ? <Icon name={paused ? 'play' : 'pause'} size={18}/> : reduced ? 'Reduced motion enabled' : paused ? 'Resume motion' : 'Pause motion'}
      </button>
    </div>
  </div>;
}
