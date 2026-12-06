import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

export default function SplashScreen({ onComplete, onDismiss }) {
    const splashRef = useRef(null);
    const wavePathRef = useRef(null);
    const audioCtxRef = useRef(null);
    const scheduledRef = useRef(false);
    const startTimeRef = useRef(Date.now());
    const callbacksRef = useRef({ onComplete, onDismiss });
    callbacksRef.current = { onComplete, onDismiss };
    const [audioBlocked, setAudioBlocked] = useState(false);

    // Programme les battements synchronisés avec l'avancement de la vague
    const triggerHeartbeatAudio = async () => {
        try {
            if (!audioCtxRef.current) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                audioCtxRef.current = new AudioCtx();
            }
            const ctx = audioCtxRef.current;

            if (ctx.state === 'suspended') {
                await ctx.resume();
            }

            // Si le navigateur bloque encore l'autoplay sans clic, on affiche l'indice
            if (ctx.state !== 'running') {
                setAudioBlocked(true);
                return;
            }

            setAudioBlocked(false);
            if (scheduledRef.current) return;
            scheduledRef.current = true;

            const elapsed = (Date.now() - startTimeRef.current) / 1000;
            const now = ctx.currentTime;

            // Séquence sonore longue (~4.2s) calée sur les 4 groupes de pics de la vague
            const beats = [
                { time: 0.25, freq: 72, dur: 0.30, gain: 0.75 },
                { time: 0.55, freq: 56, dur: 0.40, gain: 0.60 },
                { time: 1.25, freq: 82, dur: 0.34, gain: 0.85 },
                { time: 1.60, freq: 62, dur: 0.45, gain: 0.65 },
                { time: 2.35, freq: 94, dur: 0.36, gain: 0.90 },
                { time: 2.75, freq: 118, dur: 1.15, gain: 0.55 } // Onde longue finale
            ];

            beats.forEach(({ time, freq, dur, gain }) => {
                const delay = Math.max(0.02, time - elapsed);
                if (time + dur < elapsed) return; // Déjà passé

                const osc = ctx.createOscillator();
                const gainNode = ctx.createGain();

                osc.type = 'triangle'; // Plus audible que 'sine' sur les haut-parleurs d'ordinateur portable
                osc.frequency.setValueAtTime(freq, now + delay);
                osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + delay + dur);

                gainNode.gain.setValueAtTime(0.001, now + delay);
                gainNode.gain.exponentialRampToValueAtTime(gain, now + delay + 0.04);
                gainNode.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);

                osc.connect(gainNode);
                gainNode.connect(ctx.destination);

                osc.start(now + delay);
                osc.stop(now + delay + dur + 0.05);
            });
        } catch (e) {
            setAudioBlocked(true);
        }
    };

    useEffect(() => {
        startTimeRef.current = Date.now();

        // 1. Tentative immédiate au chargement
        triggerHeartbeatAudio();

        // 2. Déblocage instantané au moindre clic, toucher ou touche clavier
        const handleUserGesture = () => {
            triggerHeartbeatAudio();
        };

        window.addEventListener('click', handleUserGesture);
        window.addEventListener('touchstart', handleUserGesture);
        window.addEventListener('keydown', handleUserGesture);

        // 3. Animation GSAP de la vague irrégulière bord à bord (4.4s)
        const tl = gsap.timeline({
            onComplete: () => {
                if (callbacksRef.current.onComplete) callbacksRef.current.onComplete(true);
                if (callbacksRef.current.onDismiss) callbacksRef.current.onDismiss(true);
            }
        });

        const pathEl = wavePathRef.current;
        if (pathEl) {
            const length = pathEl.getTotalLength();
            gsap.set(pathEl, {
                strokeDasharray: length,
                strokeDashoffset: length
            });

            tl.to(pathEl, {
                strokeDashoffset: 0,
                duration: 2.8,
                ease: 'power2.inOut'
            })
                .to(
                    pathEl,
                    {
                        scaleY: 1.4,
                        transformOrigin: '50% 50%',
                        duration: 0.45,
                        yoyo: true,
                        repeat: 3,
                        ease: 'sine.inOut'
                    },
                    '-=0.8'
                )
                .to(splashRef.current, {
                    opacity: 0,
                    duration: 0.7,
                    ease: 'power2.out',
                    pointerEvents: 'none'
                });
        }

        return () => {
            tl.kill();
            window.removeEventListener('click', handleUserGesture);
            window.removeEventListener('touchstart', handleUserGesture);
            window.removeEventListener('keydown', handleUserGesture);
            if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
                audioCtxRef.current.close().catch(() => { });
            }
        };
    }, []);

    return (
        <div
            ref={splashRef}
            onClick={triggerHeartbeatAudio}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070b12] overflow-hidden cursor-pointer select-none"
        >
            {/* Titre placé en haut (pas collé au bord, avec bel espace au-dessus de la vague) */}
            <div className="absolute top-24 flex items-center gap-3">
                <svg className="w-9 h-9 text-[#0ea5e9]" viewBox="0 0 36 36" fill="none">
                    <path
                        d="M2 18H9L13 7L19 29L24 14L27 18H34"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
                <h1 className="text-4xl font-bold tracking-tight text-white">
                    OncoVision <span className="text-[#0ea5e9]">AI</span>
                </h1>
            </div>

            {/* Vague irrégulière étendue du coin gauche jusqu'au coin droit, espacée sous le titre */}
            <div className="w-screen px-0 mx-0 mt-20">
                <svg
                    className="w-full h-44 overflow-visible"
                    viewBox="0 0 1440 160"
                    preserveAspectRatio="none"
                >
                    <defs>
                        <linearGradient id="ecgGlow" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.35" />
                            <stop offset="25%" stopColor="#38bdf8" stopOpacity="1" />
                            <stop offset="75%" stopColor="#0ea5e9" stopOpacity="1" />
                            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.35" />
                        </linearGradient>
                    </defs>

                    <path
                        ref={wavePathRef}
                        d="M 0 80 L 120 80 L 145 58 L 168 98 L 195 34 L 222 132 L 248 52 L 272 90 L 305 80 L 445 80 L 472 44 L 498 122 L 526 14 L 558 146 L 588 42 L 615 98 L 645 80 L 780 80 L 808 62 L 832 95 L 862 22 L 894 138 L 925 48 L 952 88 L 985 80 L 1125 80 L 1152 48 L 1180 118 L 1212 28 L 1244 128 L 1272 60 L 1300 80 L 1440 80"
                        fill="none"
                        stroke="url(#ecgGlow)"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ filter: 'drop-shadow(0 0 10px rgba(14, 165, 233, 0.7))' }}
                    />
                </svg>
            </div>

            {/* Discret rappel uniquement si Chrome bloque le son automatique avant un clic */}
            {audioBlocked && (
                <span className="absolute bottom-10 text-xs tracking-wide text-slate-400 animate-pulse">
                    Cliquez n&apos;importe où sur l&apos;écran pour activer le son
                </span>
            )}
        </div>
    );
}
