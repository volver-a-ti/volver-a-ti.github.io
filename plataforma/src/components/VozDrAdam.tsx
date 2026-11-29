"use client";
import { useRef, useState } from "react";
import { Icono } from "./Icono";

const ONDAS = [6, 11, 8, 15, 9, 13, 5, 10, 16, 7, 12, 6, 14, 9, 11, 5, 8, 13, 7, 10];

/** Mensaje del día con la cercanía del Dr. Adam: su foto, su voz (si hay audio) y su firma. */
export function VozDrAdam({ texto, audio, foto, provisional }: { texto: string; audio: string | null; foto: string | null; provisional: boolean }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [sonando, setSonando] = useState(false);
  const [avance, setAvance] = useState(0);
  return (
    <section className="voz aparece" aria-label="Mensaje del día del Dr. Adam Arévalo">
      <div className="quien">
        {foto ? <img className="avatar" src={foto} alt="Dr. Adam Arévalo" /> : <span className="avatar-vacio" aria-hidden>A</span>}
        <div className="crece">
          <p className="antetitulo">Para ti, hoy</p>
          <p className="mini">Dr. Adam Arévalo</p>
        </div>
        {audio && (
          <button className="reproducir" aria-label={sonando ? "Pausar mensaje" : "Escuchar mensaje"}
            onClick={() => { const a = ref.current; if (!a) return; if (a.paused) { a.play(); } else { a.pause(); } }}>
            <Icono n={sonando ? "pausa" : "play"} t={16} />
          </button>
        )}
      </div>
      <p className="cita">«{texto}»</p>
      {audio && (
        <>
          <div className="ondas" aria-hidden>
            {ONDAS.map((h, i) => <i key={i} style={{ height: h, background: i / ONDAS.length < avance ? "var(--champan)" : undefined }} />)}
          </div>
          <audio ref={ref} src={audio} preload="none" onPlay={() => setSonando(true)} onPause={() => setSonando(false)}
            onTimeUpdate={(e) => setAvance(e.currentTarget.currentTime / (e.currentTarget.duration || 1))} onEnded={() => { setSonando(false); setAvance(0); }} />
        </>
      )}
      <div className="fila entre">
        <span className="firma">Adam Arévalo</span>
        {provisional && <span className="mini">Texto provisional</span>}
      </div>
    </section>
  );
}
