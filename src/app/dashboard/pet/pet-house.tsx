"use client";

import { useEffect, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { EatingPet, PetArt } from "@/components/pet-art";
import { buyPetItem, renamePet, setPetItemInUse, showPet, type PetHouseResult } from "@/lib/actions/study-pet";
import {
  CLOTHES,
  FOODS,
  FURNITURE,
  PET_PLACE,
  PLACES,
  ROOM,
  byKind,
  isFood,
  type Food,
  type PetItem,
  type PetPrice,
} from "@/lib/pet-house";
import { PET_NAME_MAX_LENGTH, STATUSES, STATUS_FULL, type PetLook, type Status } from "@/lib/study-pet";
import { petText as t } from "@/lib/text/pet";
import type { OwnedPet } from "@/lib/pet-collection";
import { MyPets } from "./my-pets";
import { RulesScroll } from "./rules-scroll";

type Doing = { what: "hug" | "ball" } | { what: "eat"; food: Food };

// How long each one plays, matching the animations in globals.css.
const LASTS = { hug: 2800, ball: 4300, eat: 6800 };

const TABS = ["play", "clothes", "furniture", "pets"] as const;

/** A spot in the room, as percentages so the room can be any size. */
const at = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }): CSSProperties => ({
  left: `${(x / ROOM.width) * 100}%`,
  top: `${(y / ROOM.height) * 100}%`,
  width: `${(w / ROOM.width) * 100}%`,
  height: `${(h / ROOM.height) * 100}%`,
});

/**
 * The pet at home: its room with whatever furniture the student has bought,
 * and the things to do - play, and spend points on snacks, clothes
 * and furniture. Playing is free and only for fun; nothing here grows the pet.
 *
 * The two sit side by side, the pet staying put while the shop scrolls, so a
 * student sees what they bought. A phone has no room for that: there the shop
 * is under the pet, and buying something brings the pet back into view.
 */
export function PetHouse({
  look,
  name,
  balance,
  prices,
  owned,
  snacksLeft,
  status,
  justHatched,
  evolveAt,
  rules,
  justEvolved,
  pets,
  children,
}: {
  look: PetLook;
  name: string;
  balance: number;
  /** Only the items on sale. */
  prices: Partial<Record<PetItem, PetPrice>>;
  owned: Partial<Record<PetItem, { inUse: boolean }>>;
  snacksLeft: number;
  status: Record<Status, number>;
  justHatched: boolean;
  /** Growth it takes to evolve; null while collecting is switched off, which hides everything about it. */
  evolveAt: number | null;
  /** How far the growing pet has got, for the rules scroll. */
  rules?: string;
  justEvolved: boolean;
  /** Every pet they have hatched, for My Pets. */
  pets: OwnedPet[];
  /** Goes under the pet, or after the shop on a phone. */
  children: ReactNode;
}) {
  const room = useRef<HTMLDivElement>(null);
  const [doing, setDoing] = useState<Doing | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("play");
  const [asking, setAsking] = useState<PetItem | null>(null);
  const [busy, setBusy] = useState<PetItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!doing) return;
    const timer = setTimeout(() => setDoing(null), LASTS[doing.what]);
    return () => clearTimeout(timer);
  }, [doing]);

  function send(item: PetItem, action: () => Promise<PetHouseResult>) {
    setBusy(item);
    setError(null);
    startTransition(async () => {
      const result = await action();
      setAsking(null);
      if (!result.ok) return setError(result.error);
      if (isFood(item)) setDoing({ what: "eat", food: item });
      // Does nothing when the pet is already in view.
      room.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  const says =
    doing?.what === "hug"
      ? t.hugged(name)
      : doing?.what === "ball"
        ? t.played(name)
        : doing?.what === "eat"
          ? t.eating(name, t.items[doing.food])
          : t.moods[look.mood](name);

  // On sale, or theirs already: something taken off sale is still theirs to use.
  const shown = <T extends PetItem>(items: readonly T[]) => items.filter((i) => prices[i] || owned[i]);
  const foods = FOODS.filter((f) => prices[f]);
  const clothes = shown(CLOTHES);
  const furniture = shown(FURNITURE);

  const cost = (item: PetItem, blocked?: string) => {
    const price = prices[item];
    if (!price) return null;
    if (pending && busy === item) return <Button disabled>{t.buying}</Button>;
    if (blocked) return <Button disabled>{blocked}</Button>;
    if (balance < price.cost) return <Button disabled>{t.needMore(price.cost - balance)}</Button>;
    if (asking === item) {
      return (
        <span className="mt-2 grid w-full grid-cols-2 gap-1.5">
          <Button tight primary disabled={pending} onClick={() => send(item, () => buyPetItem(item, price.cost))}>
            {t.confirmBuy}
          </Button>
          <Button tight disabled={pending} onClick={() => setAsking(null)}>
            {t.cancel}
          </Button>
        </span>
      );
    }
    return (
      <Button primary disabled={pending || !!doing} onClick={() => setAsking(item)}>
        {t.buy}
      </Button>
    );
  };

  const keep = (item: PetItem, on: string, off: string) => {
    const mine = owned[item];
    if (!mine) return cost(item);
    return (
      <Button disabled={pending} onClick={() => send(item, () => setPetItemInUse(item, !mine.inUse))}>
        {mine.inUse ? off : on}
      </Button>
    );
  };

  return (
    <div className="flex flex-col gap-4 md:grid md:grid-cols-[4fr_5fr] md:items-start">
      {/* On a phone this wrapper steps aside, so the shop can come before the children. */}
      <div className="contents md:sticky md:top-20 md:flex md:flex-col md:gap-4">
        <section className="overflow-hidden rounded-2xl border border-sky-100 bg-white text-center shadow-sm">
          <div ref={room} className="relative w-full scroll-mt-20 overflow-hidden" style={{ aspectRatio: `${ROOM.width} / ${ROOM.height}` }}>
            <Piece name="room" style={{ inset: 0, width: "100%", height: "100%" }} />
            {FURNITURE.filter((f) => owned[f]?.inUse).map((f) => (
              <Piece key={f} name={f} style={at(PLACES[f])} />
            ))}
            <div className={`absolute ${justHatched || justEvolved ? "animate-pet-hatch" : ""}`} style={at(PET_PLACE)}>
              {doing?.what === "eat" ? (
                <EatingPet look={look} food={doing.food} className="h-full w-full" />
              ) : (
                <div className={`h-full w-full ${doing?.what === "hug" ? "pet-hug" : doing?.what === "ball" ? "pet-header" : ""}`}>
                  <PetArt
                    look={doing ? { ...look, mood: "happy" } : look}
                    still={!!doing}
                    className="h-full w-full"
                    title={`${name}, your ${t.elements[look.element].name} pet`}
                  />
                </div>
              )}
            </div>
            {doing?.what === "hug" &&
              [
                [68, 72, 0],
                [108, 66, 0.35],
                [88, 56, 0.7],
                [62, 60, 1.05],
                [114, 78, 1.2],
              ].map(([x, y, delay]) => (
                <span key={x} className="pet-heart absolute" style={{ ...at({ x, y, w: 11, h: 10 }), animationDelay: `${delay}s` }}>
                  <Piece name="heart" style={{ inset: 0, width: "100%", height: "100%" }} />
                </span>
              ))}
            {doing?.what === "ball" && (
              <span className="pet-ball-across absolute" style={at({ x: 122, y: 106, w: 16, h: 16 })}>
                <span className="pet-ball-up absolute inset-0">
                  <Piece name="ball" style={{ inset: 0, width: "100%", height: "100%" }} />
                </span>
              </span>
            )}
          </div>
          <div className="relative p-5">
            {evolveAt !== null && <RulesScroll evolveAt={evolveAt} progress={rules} className="absolute top-3 right-3" />}
            <h1 className="text-2xl font-bold text-sky-950">
              {name}
              {look.rare && (
                <span className="ml-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 align-middle text-xs font-semibold text-amber-800">
                  ✦ {t.rare}
                </span>
              )}
            </h1>
            <p className="text-sm text-gray-500">{t.elements[look.element].name}</p>
            {prices.rename && <Rename key={name} name={name} price={prices.rename} balance={balance} />}
            <p className="mt-2 text-sky-900" aria-live="polite">
              {says}
            </p>
            {/* Playing with it cheers it up, for as long as it lasts. */}
            <StatusBars status={doing ? { ...status, mood: STATUS_FULL } : status} />
          </div>
        </section>
        <div className="order-last md:order-none">{children}</div>
      </div>

      <section className="rounded-2xl border border-sky-100 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1 rounded-xl bg-sky-50 p-1" role="tablist">
            {TABS.filter((id) => id !== "pets" || evolveAt !== null).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => {
                  setTab(id);
                  setAsking(null);
                  setError(null);
                }}
                className={`rounded-lg px-2 py-1.5 text-sm font-semibold whitespace-nowrap sm:px-3 ${
                  tab === id ? "bg-white text-sky-950 shadow-sm" : "text-gray-500 hover:text-sky-900"
                }`}
              >
                {t[id]}
              </button>
            ))}
          </div>
          <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-800">
            {t.points(balance)}
          </span>
        </div>
        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {error}
          </p>
        )}

        {tab === "play" && (
          <>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {(["hug", "ball"] as const).map((what) => (
                <button
                  key={what}
                  type="button"
                  disabled={!!doing || pending}
                  onClick={() => setDoing({ what })}
                  className="flex items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-3 font-semibold text-sky-950 hover:bg-sky-100 disabled:opacity-50"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/pet/house/${what === "hug" ? "heart" : "ball"}.png`} alt="" className="h-6 w-6 object-contain" />
                  {t[what]}
                </button>
              ))}
            </div>
            <p className="mt-2 text-center text-xs text-gray-500">{t.playFree}</p>
            {foods.length > 0 && (
              <>
                <h2 className="mt-4 font-semibold text-sky-950">{t.snacks}</h2>
                <p className="mt-1 text-sm text-gray-500">{t.snacksLeft(name, snacksLeft)}</p>
              </>
            )}
            <Shelf>
              {foods.map((food) => (
                <Card key={food} item={food} price={prices[food] ?? null} picture={<Picture src={`/pet/food/${food}.png`} />}>
                  {cost(food, snacksLeft === 0 ? t.full : undefined)}
                </Card>
              ))}
            </Shelf>
          </>
        )}

        {tab === "pets" && (
          <MyPets
            pets={pets}
            disabled={pending || !!doing}
            onShow={(id) => {
              setError(null);
              startTransition(async () => {
                const result = await showPet(id);
                if (!result.ok) return setError(result.error);
                room.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
              });
            }}
          />
        )}

        {tab === "clothes" && (
          <>
            {clothes.length === 0 && <p className="mt-3 text-sm text-gray-500">{t.nothingYet}</p>}
            {byKind(clothes).map(({ kind, items }) => (
              <section key={kind} className="mt-4">
                <h2 className="font-semibold text-sky-950">{t.clothesKinds[kind]}</h2>
                <Shelf>
                  {items.map((item) => (
                    <Card
                      key={item}
                      item={item}
                      price={(!owned[item] && prices[item]) || null}
                      picture={<Picture src={`/pet/clothes/alone/${item}.png`} />}
                    >
                      {keep(item, t.wear, t.takeOff)}
                    </Card>
                  ))}
                </Shelf>
              </section>
            ))}
          </>
        )}

        {tab === "furniture" && (
          <>
            <p className="mt-3 text-sm text-gray-500">{furniture.length > 0 ? t.furnitureIntro : t.nothingYet}</p>
            <Shelf>
              {furniture.map((item) => (
                <Card
                  key={item}
                  item={item}
                  price={(!owned[item] && prices[item]) || null}
                  // The lights run the width of the room: show a few bulbs of them.
                  picture={<Picture src={`/pet/house/${item}.png`} strip={item === "lights"} />}
                >
                  {keep(item, t.putOut, t.putAway)}
                </Card>
              ))}
            </Shelf>
          </>
        )}
      </section>
    </div>
  );
}

/** Hunger, health and mood, as rows of pixel blocks. */
function StatusBars({ status }: { status: Record<Status, number> }) {
  return (
    <>
      <dl className="mt-4 flex flex-col gap-2 border-t border-sky-50 pt-4 text-left">
        {STATUSES.map((s) => (
          <div key={s} className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/pet/status/${s}.png`} alt="" className="h-6 w-6 shrink-0" />
            <dt className="w-14 shrink-0 text-sm font-semibold text-sky-950">{t.statuses[s]}</dt>
            <dd className="flex min-w-0 flex-1 items-center gap-2">
              <span className="flex min-w-0 flex-1 gap-0.5" aria-hidden>
                {Array.from({ length: STATUS_FULL }, (_, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i} src={`/pet/status/block-${i < status[s] ? s : "empty"}.png`} alt="" className="w-full max-w-7 min-w-0" />
                ))}
              </span>
              <span className="w-20 shrink-0 text-right text-xs text-gray-500">{t.statusWords[s][status[s] - 1]}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-gray-500">{t.statusHow}</p>
    </>
  );
}

/**
 * Under the pet's name: a small button that opens a box for a new one. Keyed by
 * the name where it is used, so it closes itself once the new name arrives.
 */
function Rename({ name, price, balance }: { name: string; price: PetPrice; balance: number }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const typed = value.trim();
  const short = price.cost - balance;

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-1 text-sm font-medium text-sky-700 hover:underline">
        ✏️ {t.rename}
      </button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await renamePet(typed, price.cost);
          if (!result.ok) setError(result.error);
        });
      }}
      className="mx-auto mt-3 flex max-w-xs flex-col gap-2"
    >
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={PET_NAME_MAX_LENGTH}
        aria-label={t.renameLabel(name)}
        autoFocus
        className="w-full rounded-lg border border-sky-200 px-3 py-2 text-center text-sky-950"
      />
      {(price.was != null || short > 0) && (
        <p className="text-xs text-gray-500">
          {price.was != null && <s>{t.points(price.was)}</s>} {t.points(price.cost)}{" "}
          {price.was != null && <span className="font-bold text-rose-700">{t.off(price.discount)}</span>}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {error}
        </p>
      )}
      <span className="grid grid-cols-[2fr_1fr] gap-2">
        <Button tight primary submit disabled={pending || short > 0 || !typed || typed === name}>
          {pending ? t.renaming : short > 0 ? t.needMore(short) : t.renameFor(price.cost === 0 ? t.free : t.points(price.cost))}
        </Button>
        <Button tight disabled={pending} onClick={() => setOpen(false)}>
          {t.keepName}
        </Button>
      </span>
    </form>
  );
}

function Piece({ name, style }: { name: string; style: CSSProperties }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/pet/house/${name}.png`} alt="" aria-hidden draggable={false} className="absolute max-w-none" style={style} />
  );
}

function Picture({ src, strip }: { src: string; strip?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className={strip ? "my-6 h-8 w-20 object-cover object-left" : "h-20 w-20 object-contain"} />
  );
}

function Shelf({ children }: { children: ReactNode }) {
  return <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3">{children}</ul>;
}

function Card({
  item,
  price,
  picture,
  children,
}: {
  item: PetItem;
  /** Null once it is owned. */
  price: PetPrice | null;
  picture: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className="relative flex flex-col items-center justify-end rounded-xl border border-gray-100 bg-sky-50/50 p-3 text-center">
      {price?.was != null && (
        <span className="absolute top-2 right-2 rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold text-white">
          {t.off(price.discount)}
        </span>
      )}
      {picture}
      <span className="mt-1 text-sm font-medium text-sky-950">{t.items[item]}</span>
      {price && (
        <span className="text-sm text-gray-600">
          {price.was != null && <s className="mr-1 text-xs text-gray-500">{price.was.toLocaleString("en")}</s>}
          <span className={price.was != null ? "font-semibold text-rose-700" : ""}>{price.cost === 0 ? t.free : t.points(price.cost)}</span>
        </span>
      )}
      {children}
    </li>
  );
}

function Button({
  primary,
  tight,
  submit,
  disabled,
  onClick,
  children,
}: {
  primary?: boolean;
  /** One of a pair, sharing a row. */
  tight?: boolean;
  /** Sends the form it is in. */
  submit?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type={submit ? "submit" : "button"}
      disabled={disabled}
      onClick={onClick}
      className={`w-full rounded-lg py-1.5 text-sm font-semibold disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500 ${
        tight ? "px-1" : "mt-2 px-3"
      } ${primary ? "bg-sky-600 text-white hover:bg-sky-700" : "border border-gray-300 bg-white text-sky-950 hover:bg-gray-50"}`}
    >
      {children}
    </button>
  );
}
