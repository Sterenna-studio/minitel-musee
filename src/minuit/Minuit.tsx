import { useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useLang } from "../i18n";
import { findEntry } from "../demo/catalog";
import { Office, places, type Place } from "./Office";
import "./minuit.css";

// A filtered, looping noise bed, created only after the visitor enables audio.
function rain(ctx: AudioContext) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() - 0.5) * 0.045;
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  filter.frequency.value = 1450;
  source.buffer = buffer;
  source.loop = true;
  source.connect(filter).connect(ctx.destination);
  source.start();
}
const storage = "musee:minuit:1";
const initial = {
  grid: 158,
  lit: false,
  drawer: false,
  tape: false,
  called: false,
  played: false,
  reverse: false,
  online: false,
  minutes: 1427,
  end: "",
};
function resume() {
  try {
    const data = JSON.parse(localStorage.getItem(storage) || "null");
    if (
      data &&
      Object.entries(initial).every(([k, v]) => typeof data[k] === typeof v) &&
      ["", "save", "home"].includes(data.end) &&
      Number.isInteger(data.grid) &&
      data.grid >= 0 &&
      data.grid <= 511 &&
      Number.isInteger(data.minutes) &&
      data.minutes >= 0 &&
      data.minutes < 1440
    )
      return data as typeof initial;
  } catch {
    /* Private browsing */
  }
  return initial;
}
const pad = (n: number) => String(n).padStart(2, "0");
const credit = findEntry("minitel-1").credit;
export default function Minuit() {
  const lang = useLang();
  const t = (fr: string, en: string) => (lang === "fr" ? fr : en);
  const [game, setGame] = useState(resume);
  const [lean, setLean] = useState(0);
  const [place, setPlace] = useState<Place>("desk");
  const [input, type] = useState("");
  const [error, warn] = useState("");
  const [sound, setSound] = useState(false);
  const [help, hint] = useState(false);
  const [reset, confirmReset] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  useEffect(
    () => () => {
      void audio.current?.close();
    },
    [],
  );
  useEffect(() => {
    try {
      localStorage.setItem(storage, JSON.stringify(game));
    } catch {
      /* Session only */
    }
  }, [game]);
  const { lit, drawer, tape, called, played, reverse, online, minutes, end } = game;
  const hour = end === "home" ? "08:40" : pad(Math.floor(minutes / 60)) + ":" + pad(minutes % 60);
  const midnight = minutes === 0;
  const linked = game.grid === 511;
  const ready = online && linked && midnight;
  function relay(i: number) {
    let mask = 0;
    for (let n = 0; n < 9; n++) {
      if (Math.abs((n % 3) - (i % 3)) + Math.abs(Math.floor(n / 3) - Math.floor(i / 3)) <= 1) mask |= 1 << n;
    }
    update({ grid: game.grid ^ mask });
    tone(240 + i * 50);
  }
  const relays = Array.from({ length: 9 }, (_, i) => !!(game.grid & (1 << i)));
  const repair = online && !linked;
  const update = (patch: Partial<typeof initial>) => setGame((g) => ({ ...g, ...patch }));
  function tone(f: number, delay = 0, length = 0.12) {
    const ctx = audio.current;
    if (!ctx || !sound) return;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      now = ctx.currentTime + delay;
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0.052, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + length);
  }
  function go(p: Place) {
    if (p === place) return;
    if (end) return;
    setLean(0);
    setPlace(p);
    type("");
    warn("");
    hint(false);
    tone(330);
  }
  const phone = place === "phone";
  function key(k: string) {
    if (end) return;
    if (repair && !phone) {
      if (/^[1-9]$/.test(k)) relay(Number(k) - 1);
      return;
    }
    if (end || (phone ? called : online)) return;
    if (k === "Correction" || k === "Backspace") {
      type(input.slice(0, -1));
      warn("");
      return;
    }
    if (k === "Envoi" || k === "Enter") {
      if (input === (phone ? "4723" : "2491")) {
        if (!phone && (!called || !played || !reverse)) {
          warn(t("Ligne muette. Appelez et lisez la bande.", "Silent line. Call and play the tape."));
          return;
        }
        update(phone ? { called: true } : { online: true });
        type("");
        warn("");
        tone(660);
        tone(880, 0.2);
      } else {
        warn(phone ? t("Poste inconnu.", "Unknown extension.") : t("Code refusé.", "Access denied."));
        type("");
        tone(100);
      }
    } else if (/^\d$/.test(k) && input.length < 4) {
      tone(440 + Number(k) * 43);
      type(input + k);
      warn("");
    }
  }
  const names = [
    t("Bureau", "Desk"),
    t("Lampe", "Lamp"),
    t("Tiroir", "Drawer"),
    t("Téléphone", "Phone"),
    t("Magnéto", "Recorder"),
    t("Pendule", "Clock"),
    "Minitel",
    t("Fenêtre", "Window"),
  ];
  const code = reverse ? "2   4   9   1" : "1   9   4   2";
  const lines = end
    ? [t("LIGNE COUPÉE", "DISCONNECTED"), end === "save" ? "PARIS  /  2004" : "PARIS  /  1984"]
    : ready
      ? [t("PAPA ? C’EST MOI.", "DAD? IT'S ME."), t("NE RACCROCHE PAS.", "DON'T HANG UP."), "1984  < >  2004"]
      : repair
        ? [
            t("RELAIS HORS SERVICE", "RELAY FAULT"),
            ...[0, 3, 6].map((i) =>
              relays
                .slice(i, i + 3)
                .map((on, j) => (on ? "[+]" : "[" + (i + j + 1) + "]"))
                .join("  "),
            ),
          ]
        : online
          ? [t("DÉCALAGE TEMPOREL", "TIME OFFSET"), hour, t("SYNCHRO À 00:00", "SYNC AT 00:00")]
          : [
              t("MESSAGE EN ATTENTE", "MESSAGE WAITING"),
              "31.12.84  >  31.12.94",
              t("CODE BANDE", "TAPE CODE") + "  " + (phone ? "" : input).padEnd(4, "_"),
              "ENVOI  ▸",
            ];
  const clue = !called
    ? t(
        "Éclairez la note. Le poste est l’heure d’arrivée, minutes avant heures.",
        "Light the note. Dial the arrival time, minutes first.",
      )
    : !tape
      ? t("Une cassette attend dans le tiroir.", "There is a cassette in the drawer.")
      : !played || !reverse
        ? t("Au magnétophone, écoutez la face B.", "Play side B on the recorder.")
        : !online
          ? t(
              "Saisissez les quatre chiffres de la face B sur le Minitel.",
              "Enter side B’s four digits on the Minitel.",
            )
          : !linked
            ? t("Après réinitialisation des relais, appuyez sur 1, 5 et 8.", "Reset the relays, then press 1, 5 and 8.")
            : !midnight
              ? t("Avancez la pendule jusqu’à 00:00.", "Advance the clock to 00:00.")
              : t("Retournez au Minitel.", "Return to the Minitel.");
  function play() {
    update({ played: true });
    code.split(/ +/).forEach((n, i) => tone(250 + Number(n) * 66, i * 0.33, 0.3));
  }
  const keypad = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        key("Envoi");
      }}
    >
      <input
        aria-label={t("Quatre chiffres", "Four digits")}
        autoComplete="off"
        inputMode="numeric"
        placeholder="· · · ·"
        value={input}
        onChange={(e) => {
          type(e.target.value.replace(/\D/g, "").slice(0, 4));
          warn("");
        }}
      />
      <div className="mn-keys">
        {[..."123456789", "←", "0", "↵"].map((k) => (
          <button type="button" key={k} onClick={() => key(k === "←" ? "Correction" : k === "↵" ? "Envoi" : k)}>
            {k}
          </button>
        ))}
      </div>
      <button className="mn-primary">{phone ? t("Appeler", "Call") : t("Envoi", "Send")}</button>
      <div role="alert">{error}</div>
    </form>
  );
  const panels = {
    window: (
      <>
        <p>
          {t(
            "Sur la vitre, quelqu’un a tracé une date dans la buée. Le 31 décembre 1984, à 23 h 47. Dix ans jour pour jour.",
            "A date appears in the mist on the glass. 31 December 1984, 23:47. Exactly ten years ago.",
          )}
        </p>
        <p>
          {t(
            "Papa disait toujours que le standard lisait l’heure à l’envers. Les minutes d’abord.",
            "Dad always said the switchboard read time backwards. Minutes first.",
          )}
        </p>
        {[-1, 0, 1].map((n, i) => (
          <button key={n} aria-pressed={lean === n} onClick={() => setLean(n)}>
            {[t("Gauche", "Left"), t("Centre", "Centre"), t("Droite", "Right")][i]}
          </button>
        ))}
      </>
    ),
    desk: (
      <>
        <p>
          {t(
            "Paris, réveillon 1994. Vous videz le bureau de votre père, disparu il y a dix ans. Son Minitel vient de recevoir un message daté de la nuit de sa disparition.",
            "Paris, New Year’s Eve 1994. You’re clearing out your father’s office ten years after he vanished. His Minitel has just received a message dated the night he disappeared.",
          )}
        </p>
        <p>
          {t(
            "Une note dépasse sous la lampe. Sur le magnétophone, une bande manque.",
            "A note lies under the lamp. The recorder is missing a tape.",
          )}
        </p>
      </>
    ),
    lamp: (
      <>
        <p>
          {lit
            ? t(
                "« Standard de nuit — numéro interne : les minutes puis les heures de mon arrivée. Pointeuse : 23 h 47. »",
                "“Night desk — extension: minutes then hours of my arrival. Clocked in at 23:47.”",
              )
            : t("L’encre au crayon est presque invisible.", "The pencil marks are barely visible.")}
        </p>
        <button
          onClick={() => {
            update({ lit: !lit });
            tone(170);
          }}
        >
          {lit ? t("Éteindre", "Switch off") : t("Allumer", "Switch on")}
        </button>
      </>
    ),
    drawer: (
      <>
        <p>
          {tape
            ? t(
                "Il reste une photo. Au dos, votre écriture d’enfant : « Papa et moi, 1984 »",
                "A photo remains. In your childhood handwriting: “Dad and me, 1984”",
              )
            : drawer
              ? t("Une cassette C60 marquée « À ma fille »", "A C60 tape labelled “To my daughter”")
              : t("La poignée de laiton est froide.", "The brass handle is cold.")}
        </p>
        <button
          onClick={() => {
            update({ drawer: !drawer });
            tone(140);
          }}
        >
          {drawer ? t("Fermer", "Close") : t("Ouvrir", "Open")}
        </button>
        {drawer && !tape && (
          <button onClick={() => update({ tape: true })}>{t("Insérer dans le magnéto", "Load into recorder")}</button>
        )}
      </>
    ),
    phone: called ? (
      <p>
        {t(
          "« Ici le standard. Votre père a laissé quatre tonalités. Écoutez la cassette à rebours. La face B ouvre sa messagerie. »",
          "“Night desk. Your father left four tones. Play the tape backwards. Side B opens his inbox.”",
        )}
      </p>
    ) : (
      <>
        <p>{t("Standard de nuit · poste interne", "Night desk · extension")}</p>
        {keypad}
      </>
    ),
    tape: !tape ? (
      <p>{t("Logement vide. Cherchez une cassette.", "Empty deck. Find a tape.")}</p>
    ) : (
      <>
        <p>{reverse ? "B ◀" : "A ▶"} · C60</p>
        {played && (
          <>
            <strong>{code}</strong>
            <p>
              {reverse
                ? t("« Si tu me lis, il est encore temps. »", "“If you read this, there’s still time.”")
                : t("« J’entends ta voix dix ans trop tôt… »", "“I hear your voice ten years too soon…”")}
            </p>
          </>
        )}
        <button onClick={play}>{t("Lecture", "Play")}</button>
        <button onClick={() => update({ reverse: !reverse, played: false })}>
          {t("Retourner la bande", "Flip tape")}
        </button>
      </>
    ),
    clock: (
      <>
        <strong>{hour}</strong>
        <p>
          {t(
            "La grande aiguille accroche. Le temps ne passe plus que sous vos doigts.",
            "The minute hand sticks. Time moves only at your touch.",
          )}
        </p>
        {[-5, -1, 1, 5].map((n) => (
          <button
            key={n}
            onClick={() => {
              update({ minutes: (minutes + n + 1440) % 1440 });
              tone(760);
            }}
          >
            {n > 0 ? "+" : ""}
            {n} min
          </button>
        ))}
      </>
    ),
    terminal: (
      <>
        <div className="mn-crt">{lines.join("\n")}</div>
        {!online ? (
          keypad
        ) : repair ? (
          <>
            <p>
              {t(
                "Allumez les neuf relais. Chaque touche inverse son état et celui de ses voisins directs, sans les diagonales.",
                "Light all nine relays. Each key switches itself and its neighbours, except diagonals.",
              )}
            </p>
            <div className="mn-keys">
              {relays.map((on, i) => (
                <button key={i} aria-pressed={on} onClick={() => relay(i)}>
                  {i + 1} {on ? "+" : "−"}
                </button>
              ))}
            </div>
            <button onClick={() => update({ grid: 158 })}>{t("Réinitialiser les relais", "Reset relays")}</button>
          </>
        ) : ready ? (
          <>
            <p>
              {t(
                "Sa réponse traverse la vitre. « J’ai une seule ligne. Je peux rentrer en 1984, ou te parler encore dix ans. »",
                "His reply comes through the glass. “One line only. I can come home in 1984 or speak to you for ten more years.”",
              )}
            </p>
            <button onClick={() => update({ end: "home" })}>{t("Ramène-le en 1984", "Bring him home in 1984")}</button>
            <button onClick={() => update({ end: "save" })}>{t("Garder la ligne", "Keep the line")}</button>
          </>
        ) : null}
      </>
    ),
  };
  return (
    <main className="mn">
      <header>
        <a href={"?mode=3d&lang=" + lang}>‹ {t("Musée 3D+", "Museum 3D+")}</a>
        <b>3615 MINUIT</b>
        <button
          aria-pressed={sound}
          onClick={() => {
            if (!sound) {
              audio.current = new AudioContext();
              void audio.current.resume();
              rain(audio.current);
            }
            if (sound) {
              void audio.current?.close();
              audio.current = null;
            }
            setSound(!sound);
          }}
        >
          {t("Son", "Sound")} {sound ? "●" : "○"}
        </button>
      </header>
      <div className="mn-room">
        <Canvas
          frameloop="demand"
          dpr={[1, 1.5]}
          camera={{ position: [1.6, 4.2, 9.1], fov: 43 }}
          fallback={<p>{t("Vue 3D indisponible. Utilisez les commandes.", "3D unavailable. Use the controls.")}</p>}
        >
          <Office
            lean={lean}
            dawn={end === "home"}
            {...{ place: end ? "window" : place, go, lit, hour, lines }}
            open={drawer}
            loaded={tape}
            press={key}
          />
        </Canvas>
      </div>
      <nav aria-label={t("Objets", "Objects")}>
        {places.map((p, i) => (
          <button disabled={!!end} key={p} aria-pressed={place === p} onClick={() => go(p)}>
            {names[i]}
          </button>
        ))}
      </nav>
      <aside>
        <small>
          PARIS / {end ? (end === "home" ? "01.01.85" : "01.01.04") : "31.12.94"} • {hour}
        </small>
        <h1>
          {end
            ? t("Après minuit", "After midnight")
            : place === "desk"
              ? t("La dernière ligne", "The last line")
              : names[places.indexOf(place)]}
        </h1>
        <section aria-live="polite">
          {end ? (
            <p>
              {end === "home"
                ? t(
                    "Dans le tiroir, une nouvelle photo de famille. À la cuisine, quelqu’un vous appelle pour le petit déjeuner. Vous aviez oublié le son de sa voix.",
                    "A new family photo in the drawer. Someone calls you to breakfast. You had forgotten the sound of his voice.",
                  )
                : t(
                    "Dix ans de conversations à minuit. Ce soir le réseau s’éteint. Sur la dernière page, trois mots : « À toi d’écrire. »",
                    "Ten years of midnight conversations. Tonight the network goes dark. On the last page: “Your turn now.”",
                  )}
            </p>
          ) : (
            panels[place]
          )}
        </section>
        {!end && (
          <>
            <button aria-expanded={help} onClick={() => hint(!help)}>
              {t("Indice", "Hint")}
            </button>
            {help && <p>{clue}</p>}
          </>
        )}
        <button
          onClick={() => {
            if (!reset) {
              confirmReset(true);
              return;
            }
            setGame(initial);
            setPlace("desk");
            type("");
            warn("");
            hint(false);
            confirmReset(false);
          }}
        >
          {reset ? t("Confirmer l’effacement", "Confirm reset") : t("Recommencer", "Restart")}
        </button>
        {reset && <button onClick={() => confirmReset(false)}>{t("Annuler", "Cancel")}</button>}
        <footer>
          <a href={credit.source}>{credit.title}</a> · {credit.author} ·{" "}
          <a href={credit.licenseUrl}>{credit.license}</a> · {t("adapté", "adapted")}
        </footer>
      </aside>
    </main>
  );
}
