import { useEffect, useId, useMemo, useRef, useState } from "react";
import { GrowingTextarea } from "@unisim/sdk";
import {
  countryName,
  divisionWord,
  hasLocation,
  loadGeo,
  suggestCountries,
  suggestDivisions,
  suggestTowns,
  townFills,
  type Location,
  type Suggestion,
} from "../lib/geo";
import { recentLocations } from "../lib/recentLocations";
import { useBookStore } from "../stores/bookStore";
import { useNoteStore } from "../stores/noteStore";
import { usePlaceStore } from "../stores/placeStore";
import { useSettingsStore } from "../stores/settingsStore";
import { searchPlaces, streetAt, type FoundPlace } from "../lib/placeSearch";
import { useT, type Key } from "../i18n";
import { preciseHere } from "./currentLocation";
import { ActionChip } from "./SuiteChips";
import { label, textareaCls, fieldInput, fieldWrap } from "./ui";

const WORD: Record<ReturnType<typeof divisionWord>, Key> = {
  county: "loc.county",
  state: "loc.state",
  province: "loc.province",
  region: "loc.region",
};

/**
 * Place (optional), Street, City, County, Country (James, 2026-10-25), with
 * City, County and Country suggested from real lists (lib/geo.ts, GeoNames,
 * offline). The lists load when this opens. A town picked from the list
 * fills its county and country; anything typed that is not in a list is kept
 * as typed. The County box is named as the country names it: County, State,
 * Province or Region.
 *
 * Above them (James, 2026-12-10): a search by name or address ("Farnham Sea
 * Cadets"), and "Use where I am", which fills in the nearest street. Those two
 * ask Photon (lib/placeSearch.ts), only when used.
 */
export function LocationFields({
  value,
  onChange,
  withPlace = true,
  onFoundName,
}: {
  value: Location;
  onChange: (next: Location) => void;
  withPlace?: boolean;
  /** Without a Place box (a place's own address): a found place's name, for the place's Name. */
  onFoundName?: (name: string) => void;
}) {
  const t = useT();
  const ids = useId();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    loadGeo()
      .then(() => live && setReady(true))
      .catch(() => {
        // Offline and never loaded: the boxes still take what is typed.
      });
    return () => {
      live = false;
    };
  }, []);
  const set = (p: Partial<Location>) => {
    const next = { ...value, ...p };
    for (const k of Object.keys(next) as (keyof Location)[])
      if (!next[k]) delete next[k];
    onChange(next);
  };
  // The country box shows the name; the code is what is kept.
  const [countryText, setCountryText] = useState(() =>
    countryName(value.country, t.locale),
  );
  useEffect(
    () => setCountryText(countryName(value.country, t.locale)),
    [value.country, t.locale],
  );
  // Adding one, not changing one: the last few used are offered.
  const [hadOne] = useState(() => hasLocation(value));
  const word = WORD[divisionWord(value.country)];

  return (
    <div className="space-y-4">
      <PlaceFinder
        recent={!hadOne}
        onFound={(fill) => {
          if (!withPlace && fill.place) onFoundName?.(fill.place);
          onChange(
            tidyLocation({
              place: withPlace ? (fill.place ?? value.place) : value.place,
              street: fill.street,
              city: fill.city,
              county: fill.county,
              country: fill.country,
            }),
          );
        }}
        onHere={(here) =>
          onChange(
            tidyLocation({
              ...value,
              street: here.street ?? value.street,
              city: here.city,
              county: here.county,
              country: here.country,
            }),
          )
        }
      />
      {withPlace && (
        <div>
          <label htmlFor={`${ids}-p`} className={label}>
            {t("loc.place")}
          </label>
          <span className={fieldWrap}>
            <input
              id={`${ids}-p`}
              className={fieldInput}
              value={value.place ?? ""}
              placeholder={t("place.name_placeholder")}
              onChange={(e) => set({ place: e.target.value })}
            />
          </span>
        </div>
      )}
      <div>
        <label htmlFor={`${ids}-s`} className={label}>
          {t("loc.street")}
        </label>
        <GrowingTextarea
          id={`${ids}-s`}
          className={textareaCls}
          rows={2}
          value={value.street ?? ""}
          onChange={(e) => set({ street: e.target.value })}
        />
      </div>
      <SuggestInput
        id={`${ids}-c`}
        label={t("loc.city")}
        value={value.city ?? ""}
        onChange={(city) => set({ city })}
        suggest={(q) =>
          ready
            ? suggestTowns(q, {
                country: value.country,
                county: value.county,
                locale: t.locale,
              })
            : []
        }
        onPick={(s) => set(s.town ? townFills(s.town) : { city: s.value })}
      />
      <SuggestInput
        id={`${ids}-d`}
        label={t(word)}
        value={value.county ?? ""}
        onChange={(county) => set({ county })}
        suggest={(q) => (ready ? suggestDivisions(q, value.country) : [])}
        onPick={(s) => set({ county: s.value })}
      />
      <SuggestInput
        id={`${ids}-n`}
        label={t("loc.country")}
        value={countryText}
        onChange={(text) => {
          setCountryText(text);
          // Typed in full and it is a country: keep its code; else as typed.
          const exact = ready
            ? suggestCountries(text, t.locale, 1).find(
                (s) => s.value.toLowerCase() === text.trim().toLowerCase(),
              )
            : undefined;
          set({ country: exact?.code ?? text });
        }}
        suggest={(q) => (ready ? suggestCountries(q, t.locale) : [])}
        onPick={(s) => {
          setCountryText(s.value);
          set({ country: s.code ?? s.value });
        }}
      />
    </div>
  );
}

function tidyLocation(loc: Location): Location {
  const out: Location = {};
  for (const k of Object.keys(loc) as (keyof Location)[])
    if (loc[k]) out[k] = loc[k];
  return out;
}

/** How long typing pauses before the search goes off, ms. */
const SEARCH_PAUSE = 600;

/**
 * Search for a place by name or address, and "Use where I am". A pick fills
 * the boxes below; what was there is replaced (the Place name is kept when
 * the result has none).
 */
function PlaceFinder({
  recent,
  onFound,
  onHere,
}: {
  /** Offer the last few locations used, until something is typed. */
  recent: boolean;
  onFound: (fill: Location) => void;
  onHere: (here: Location) => void;
}) {
  const t = useT();
  const id = useId();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<FoundPlace[]>([]);
  const [state, setState] = useState<"idle" | "busy" | "none" | "failed">(
    "idle",
  );
  const [here, setHere] = useState<"idle" | "busy" | "failed">("idle");
  const run = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const recents = useMemo(() => {
    if (!recent) return [];
    const on = useSettingsStore.getState();
    return recentLocations(
      [
        ...useBookStore.getState().contacts,
        ...(on.notes ? useNoteStore.getState().notes : []),
        ...(on.places ? usePlaceStore.getState().places : []),
      ].map((x) => ({
        location: x.location,
        updatedAt: x.updatedAt,
        // Only a place's own name names its location; a person's is not one.
        name: "website" in x ? x.name : undefined,
      })),
      t.locale,
    );
  }, [recent, t.locale]);

  const search = (text: string) => {
    clearTimeout(timer.current);
    run.current?.abort();
    if (text.trim().length < 3) {
      setFound([]);
      setState("idle");
      return;
    }
    const ctl = new AbortController();
    run.current = ctl;
    setState("busy");
    void (async () => {
      try {
        await loadGeo().catch(() => undefined);
        const list = await searchPlaces(text, t.locale, ctl.signal);
        if (ctl.signal.aborted) return;
        setFound(list);
        setState(list.length ? "idle" : "none");
      } catch {
        if (!ctl.signal.aborted) setState("failed");
      }
    })();
  };
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      run.current?.abort();
    },
    [],
  );

  const pick = (f: Pick<FoundPlace, "fill">) => {
    onFound(f.fill);
    run.current?.abort();
    setQ("");
    setFound([]);
    setState("idle");
  };

  const findHere = async () => {
    setHere("busy");
    const pos = await preciseHere();
    if (!pos) {
      setHere("failed");
      return;
    }
    await loadGeo().catch(() => undefined);
    const loc = await streetAt(pos.lat, pos.lng);
    if (!loc.street && !loc.city) {
      setHere("failed");
      return;
    }
    onHere(loc);
    setHere("idle");
  };

  const message =
    state === "busy"
      ? t("loc.searching")
      : state === "none"
        ? t("loc.search_none")
        : state === "failed"
          ? t("loc.search_failed")
          : null;

  return (
    <div className="space-y-2">
      <label htmlFor={`${id}-q`} className={label}>
        {t("loc.search")}
      </label>
      <div className="relative">
        {/* A magnifying glass, so the box reads as a search at a glance (James, 2026-12-10). */}
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        <span className={`${fieldWrap} pl-10`}>
          <input
            id={`${id}-q`}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            className={fieldInput}
            value={q}
            placeholder={t("loc.search_placeholder")}
            aria-controls={`${id}-found`}
            onChange={(e) => {
              const text = e.target.value;
              setQ(text);
              clearTimeout(timer.current);
              timer.current = setTimeout(() => search(text), SEARCH_PAUSE);
            }}
            onKeyDown={(e) => {
              // Inside a form: Return searches, it does not save.
              if (e.key === "Enter") {
                e.preventDefault();
                search(q);
              }
            }}
          />
        </span>
      </div>
      {recents.length > 0 && !q.trim() && (
        <div>
          <p className={label}>{t("loc.recent")}</p>
          <ul className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
            {recents.map((r, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => pick(r)}
                  className="flex min-h-[44px] w-full flex-col items-start justify-center px-3 py-2 text-left hover:bg-slate-800"
                >
                  <span className="text-sm text-slate-100">{r.title}</span>
                  {r.detail && (
                    <span className="text-xs text-slate-500">{r.detail}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {found.length > 0 && (
        <ul
          id={`${id}-found`}
          className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900"
        >
          {found.map((f, i) => (
            <li key={`${f.title}-${f.detail}-${i}`}>
              <button
                type="button"
                onClick={() => pick(f)}
                className="flex w-full flex-col items-start px-3 py-2 text-left hover:bg-slate-800"
              >
                <span className="text-sm text-slate-100">{f.title}</span>
                {f.detail && (
                  <span className="text-xs text-slate-500">{f.detail}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {message && (
        <p
          className={`text-xs ${state === "failed" ? "text-red-400" : "text-slate-400"}`}
          role="status"
        >
          {message}
        </p>
      )}
      {(found.length > 0 || state === "none") && (
        <p className="text-[11px] text-slate-500">{t("loc.search_credit")}</p>
      )}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <ActionChip
          icon="📍"
          onClick={() => void findHere()}
          disabled={here === "busy"}
        >
          {here === "busy" ? t("loc.here_busy") : t("loc.here")}
        </ActionChip>
        {here === "failed" && (
          <span className="text-xs text-red-400" role="status">
            {t("loc.here_failed")}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * A box with a short list of suggestions under it while you type: tap one (or
 * arrow down and Enter) to take it. An inline list, not a popup, so it works
 * the same in a phone sheet and a website dialog.
 */
function SuggestInput({
  id,
  label: name,
  value,
  onChange,
  suggest,
  onPick,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  suggest: (q: string) => Suggestion[];
  onPick: (s: Suggestion) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const list = open && value.trim() ? suggest(value) : [];
  const shown = list.length === 1 && list[0].value === value ? [] : list;
  const pick = (s: Suggestion) => {
    onPick(s);
    setOpen(false);
    setActive(-1);
  };
  return (
    <div>
      <label htmlFor={id} className={label}>
        {name}
      </label>
      <span className={fieldWrap}>
        <input
          id={id}
          className={fieldInput}
          value={value}
          role="combobox"
          aria-expanded={shown.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${id}-o${active}` : undefined}
          autoComplete="off"
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (!shown.length) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(shown.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === "Enter" && active >= 0) {
              e.preventDefault();
              pick(shown[active]);
            } else if (e.key === "Escape") setOpen(false);
          }}
        />
      </span>
      {shown.length > 0 && (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="mt-1 overflow-hidden rounded-xl border border-slate-800 bg-slate-900"
        >
          {shown.map((s, i) => (
            <li
              key={`${s.value}-${s.detail ?? ""}-${i}`}
              id={`${id}-o${i}`}
              role="option"
              aria-selected={i === active}
            >
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(s)}
                className={`flex w-full flex-col items-start px-3 py-2 text-left ${i === active ? "bg-slate-800" : "hover:bg-slate-800"}`}
              >
                <span className="text-sm text-slate-100">{s.value}</span>
                {s.detail && (
                  <span className="text-xs text-slate-500">{s.detail}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
