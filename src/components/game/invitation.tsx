import { useEffect, useRef, useState } from "react";
import { ArrowLeft, CalendarDays, ChevronRight, Feather, MoonStar } from "lucide-react";
import type { Method } from "@/lib/game";
import { SILENT_QUESTION } from "@/lib/game/silent";
import { normalizeModelDateInput, normalizeQuestion, QUESTION_LIMIT } from "@/lib/local-session";
import { ParlorTargets } from "./ambience";
import { foley, meow } from "./foley";
import { forChosenDay, hosts } from "./hosts";
import s from "./invitation.module.css";

function localDay(now = new Date()) {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part, i) => String(part).padStart(i ? 2 : 4, "0"))
    .join("-");
}

// The choice marks echo the objects on each cat's table.
function Mark({ method, index }: { method: Method; index: number }) {
  return (
    <svg aria-hidden="true" width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor"
      strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.25">
      {method === "lot" ? (
        <g transform="rotate(18 16 16)">
          <path d="M11 5Q16 1 21 5V26L16 30L11 26Z" fill="#a33b22" />
          <path d="M13 9h6m-6 14h6M16 12v8m-3-4h6" />
          <circle cx="16" cy="6" r="1" fill="currentColor" stroke="none" />
        </g>
      ) : method === "coins" ? (
        <g transform="rotate(-12 16 16)">
          <circle cx="16" cy="16" r="12.5" fill="#193b38" />
          <circle cx="16" cy="16" r="10" strokeWidth=".65" />
          <path d="M13 13h6v6h-6zM16 8v2m0 12v2m-8-8h2m12 0h2" />
        </g>
      ) : (
        <g transform="rotate(12 16 16)">
          <rect x="7" y="3" width="18" height="26" rx="2" fill="#30234c" />
          <path d={["M16 8Q17 15 22 16Q17 17 16 24Q15 17 10 16Q15 15 16 8Z",
            "M18 10A6 6 0 1 0 21 20Q13 19 18 10Z", "M16 22 11 16Q8 10 16 12Q24 10 21 16Z"][index]} fill="currentColor" />
          <path d="M10 6h1m10 20h1" />
        </g>
      )}
    </svg>
  );
}

export type Origin = { x: number; y: number; size: number };

export function Invitation({
  method, sound, reader, greeting, changeGreeting, draft, write, chosenDay, setDay, start, settings,
}: {
  method: Method;
  sound: boolean;
  reader: string;
  greeting: number;
  changeGreeting: (index: number) => void;
  draft: string;
  write: (value: string) => void;
  chosenDay: string;
  setDay: (day: string) => void;
  start: (question: string, date: string, from?: Origin) => void;
  settings: () => void;
}) {
  const host = hosts[method];
  const [writing, setWriting] = useState(false);
  const [calendar, setCalendar] = useState(false);
  const [today, setToday] = useState(localDay);
  const [error, setError] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const pet = host.pets[greeting - 1];
  const day = chosenDay || today;
  const isToday = day === today;
  const line = pet?.reply ?? (!isToday && method === "lot" ? "挑好日子啦？摇一签看看吧！" : host.invite);
  const ready = writing && !!draft.trim();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      clearTimeout(timer);
      const now = new Date();
      setToday(localDay(now));
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = setTimeout(refresh, next.getTime() - now.getTime());
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  function begin(text: string, source?: HTMLElement) {
    const normal = normalizeQuestion(text);
    const when = normalizeModelDateInput(chosenDay || localDay());
    if (!normal.ok) {
      setError(normal.error);
      field.current?.focus();
    } else if (!when.ok || !when.date) {
      setCalendar(true);
      setError("请选一个有效日期。");
    } else {
      const box = source?.getBoundingClientRect();
      start(normal.question, when.date, source && box ? {
        x: box.left + box.width / 2,
        y: box.top + box.height / 2,
        size: parseFloat(getComputedStyle(source).fontSize),
      } : undefined);
    }
  }
  function edit(enabled: boolean) {
    setCalendar(false);
    setWriting(enabled);
    setError("");
  }
  function petCat() {
    edit(false);
    changeGreeting((greeting + 1) % (host.pets.length + 1));
    if (sound) meow(method, (greeting % 2 === 0) === (method === "tarot") ? "chirp" : "purr");
  }

  return (
    <div className={s.scene} onKeyDown={(e) => {
      if (e.key !== "Escape" || e.nativeEvent.isComposing || e.repeat || !(writing || calendar)) return;
      e.preventDefault();
      if (calendar) setCalendar(false);
      else edit(false);
    }}>
      <ParlorTargets
        kind={method}
        name={host.name}
        hint={!pet && !writing}
        written={ready}
        begin={() => ready ? begin(draft) : writing ? field.current?.focus() : edit(true)}
        onPet={petCat}
      />
      <section data-ask="" className={s.talk} aria-label={host.name + "邀你" + host.art}>
        <div className={s.speaker}>
          <b>{host.name}</b><span>{host.art} · {host.subject}</span>
        </div>
        <h1 aria-live="polite" className={s.line} data-reply={!!pet && !writing}>
          <span key={writing ? "writing" : greeting}>{writing ? host.writing : isToday ? line : forChosenDay(line)}</span>
        </h1>
        {writing ? (
          <div className={s.letter}>
            <textarea
              id="question" ref={field} autoFocus rows={3} enterKeyHint="go"
              aria-label={"写下想问" + host.name + "的事"}
              placeholder={"想问" + host.name + "什么？"}
              value={draft} maxLength={QUESTION_LIMIT}
              onChange={(e) => {
                write(e.target.value);
                setError("");
                if (sound && e.target.value.length % 4 === 1) foley("ink", 0.34);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229) {
                  e.preventDefault();
                  begin(draft);
                }
              }}
            />
            <div className={s.other}>
              <button data-choices="" onClick={() => edit(false)}><ArrowLeft />换个问题</button>
              <button data-begin="" onClick={() => begin(draft)}>{host.begin}<ChevronRight /></button>
            </div>
          </div>
        ) : (
          <>
            <div className={s.options} key={greeting}>
              {(pet?.examples ?? host.examples).map((example, index) => {
                const prompt = isToday ? example : forChosenDay(example);
                return (
                  <button data-suggestion="" key={example}
                    onClick={(e) => begin(prompt, e.currentTarget.querySelector("span") ?? undefined)}>
                    <Mark method={method} index={index} />
                    <span>{prompt}</span>
                    <i aria-hidden="true" />
                  </button>
                );
              })}
            </div>
            <div className={s.other}>
              <button data-write="" onClick={() => edit(true)}>
                <Feather />{draft ? "继续写" : "自由提问"}
              </button>
              <button data-silent="" onClick={(e) => begin(SILENT_QUESTION, e.currentTarget)}><MoonStar />心中默念</button>
            </div>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className={s.note}>
          <button data-calendar="" aria-label={"更改日期，" + (isToday ? "今天 " : "") + day} aria-expanded={calendar}
            onClick={() => setCalendar(!calendar)}>
            <CalendarDays />
            {calendar ? "收起" : isToday ? "今天 · " + Number(day.slice(5, 7)) + "月" + Number(day.slice(8)) + "日" : day}
          </button>
          {calendar ? (
            <>
              <input id="date" aria-label="选择日期" type="date" min="0001-01-01" max="9999-12-31"
                defaultValue={day} onInput={(e) => {
                  // Leave an incomplete year/month in the native editor.
                  // Applying today's value on every key would reset a leap day.
                  setDay(e.currentTarget.value);
                  setError("");
                }} />
              <button onClick={() => { setDay(""); setCalendar(false); setError(""); }}>今天</button>
            </>
          ) : (
            <button className={s.reader} onClick={settings}>{reader}<ChevronRight /></button>
          )}
        </div>
      </section>
    </div>
  );
}
