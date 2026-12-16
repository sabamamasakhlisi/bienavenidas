"use client";

import { Fragment, useRef, useState, type ReactNode } from "react";

import { useTranslations } from "next-intl";

import { useCart } from "@/features/checkout/cart";

import { AddToCart } from "./AddToCart";
import { BookCover } from "./BookCover";
import { FadedText } from "./FadedText";
import { NotifyLink } from "./NotifyLink";
import { Shelf } from "./Shelf";
import type { ShelfItem } from "./catalog";
import type { BookView } from "./view";

/**
 * The page below the shelf.
 *
 * Reading state lives here because the shelf and the quotes share it: a quote
 * shows on its own until it is opened, and clicking a title up on the shelf is
 * just another way of opening the same section.
 *
 * Two layouts, because the interaction differs and not just the widths. On a
 * pointer the entry is a quote you open; on a phone there is nothing to hover,
 * so every entry stands open from the start and the long text is what gives —
 * quote and description each get a fixed height and scroll inside it. Both are
 * in the markup and CSS picks one, which keeps the server render and the first
 * client paint identical at either size.
 *
 * Hovering a quote lifts that book's cover onto the pointer. The follower is
 * positioned by writing `style.transform` directly on each pointermove — at
 * pointer frequency, routing that through state would re-render every section.
 * Which book is hovered is derived from the event target rather than per-quote
 * enter/leave handlers, so the two can never disagree.
 */
/** The quote is set in the accent on mobile, as in the design. */
const QUOTE_COLOUR = "#F5C8E8";

/**
 * Set as in the design, in every locale — "pre-order", not its translation.
 * The plate is a wink at the reader rather than a stock-status label, and a
 * wink translated stops reading as one.
 */
const PREORDER_LABEL = "pre-order <3";

export function Reader({
  views,
  layout,
  intro,
  shelfHint,
  afterEntry,
}: {
  views: BookView[];
  layout: ShelfItem[];
  intro: readonly string[];
  shelfHint: string;
  /**
   * Sections to drop in below a given entry, by slug.
   *
   * Passed in already rendered rather than built here, so what goes between
   * the books stays a server component and this one keeps knowing only about
   * books. Today it is the merch section; it could be anything.
   */
  afterEntry?: Record<string, ReactNode>;
}) {
  const { lines } = useCart();

  /**
   * Which entry stands open.
   *
   * `undefined` means nobody has chosen yet — which is not the same as having
   * chosen to close everything, and keeping the two apart is what lets the
   * cart decide the opening state without ever overriding a later click. A
   * reader who arrives with something in the cart is mid-purchase, so that
   * entry opens: it is the one carrying the price plate and, now, the way to
   * pay from where they already are.
   */
  const inCart =
    views.find((view) => lines.some((line) => line.slug === view.book.slug))
      ?.book.slug ?? null;

  const [chosen, setChosen] = useState<string | null | undefined>(undefined);
  const openSlug = chosen === undefined ? inCart : chosen;
  const [hovered, setHovered] = useState<BookView | null>(null);
  const followerRef = useRef<HTMLDivElement>(null);
  const t = useTranslations("libros");

  const titled = Object.fromEntries(
    views.map((view) => [view.book.slug, { book: view.book, title: view.title }]),
  );

  function open(slug: string) {
    setChosen(slug);
    const target = document.getElementById(`book-${slug}`);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    target.focus({ preventScroll: true });
  }

  function trackPointer(event: React.PointerEvent) {
    // The follower is a cover carried on the cursor; a finger has no cursor to
    // carry it on, and a drag would leave it stranded mid-page.
    if (event.pointerType !== "mouse") return;

    const node = followerRef.current;
    if (node) {
      node.style.transform = `translate3d(${event.clientX + 18}px, ${
        event.clientY - 40
      }px, 0)`;
    }

    const slug = (event.target as Element | null)
      ?.closest<HTMLElement>("[data-quote-slug]")
      ?.dataset.quoteSlug;

    const next = slug
      ? (views.find((view) => view.book.slug === slug) ?? null)
      : null;
    if (next?.book.slug !== hovered?.book.slug) setHovered(next);
  }

  // The open call is a submissions notice, not a title to read and buy, so it
  // stands on the shelf but gets no reading block.
  const reading = views.filter(
    (view) => view.book.slug !== "open-call-sad-girls",
  );

  return (
    <>
      <Shelf
        layout={layout}
        books={titled}
        intro={intro}
        hint={shelfHint}
        onSelect={open}
      />

      <div onPointerMove={trackPointer} onPointerLeave={() => setHovered(null)}>
        {reading.map((view, index) => {
          const isOpen = openSlug === view.book.slug;

          // Zig-zag: the first block sits left, the next right, alternating
          // down the page. Keyed off display position rather than catalogue
          // position, so hiding an entry doesn't break the rhythm.
          const onLeft = index % 2 === 0;

          // Mirrored rather than merely nudged across: a right-hand block runs
          // its tracks in reverse and sets its text to match, so the quote
          // still hugs the outer edge and the two sides read as a pair. The
          // reversal lives in `.product-grid--mirrored`; see `globals.css`.
          // Logical properties (`text-start`/`text-end`) keep that true if an
          // RTL locale is ever added.

          /**
           * What names the entry.
           *
           * A title that isn't out yet doesn't name itself: the block is a
           * notice rather than a listing, so it says so and lets the blurb and
           * the notify-me control carry the rest. Set in the interface's
           * language even where the book's own text is not — "Próximamente" is
           * the shop speaking, not the author.
           */
          const heading = view.isComingSoon ? (
            <h2 className="text-[13px] tracking-[0.12em] uppercase">
              {view.stockLabel}
            </h2>
          ) : (
            <h2 className="bask-font text-[15px] font-bold">
              {view.title}
              <span className="font-normal">, {view.author}</span>
            </h2>
          );

          // Whatever stands where the price stands. Built once and placed by
          // both layouts, so the three cases can't drift apart.
          const control = view.isOpenCall ? (
            <p className="bg-brand px-4 py-2 text-center text-[13px]">
              {t("openCall")}
            </p>
          ) : view.isComingSoon ? (
            <NotifyLink title={view.title} />
          ) : view.isSoldOut ? (
            // Nothing to add, so nothing that looks like it can be added: the
            // last place to stop someone is before the cart, not at the till.
            <p className="bg-brand px-4 py-2 text-center text-[13px] opacity-70">
              {view.stockLabel}
            </p>
          ) : (
            <AddToCart
              item={view.book}
              title={view.title}
              price={view.price}
              // Nothing to collect yet, so the plate names the offer rather
              // than a price it can't charge until the title exists.
              label={view.isPreorder ? PREORDER_LABEL : undefined}
            />
          );

          return (
            <Fragment key={view.book.slug}>
            <section
              id={`book-${view.book.slug}`}
              tabIndex={-1}
              className="scroll-mt-16 px-6 py-12 md:px-16 md:py-28"
            >
              {/* Capped and centred, so the left/right alternation stays a
                  rhythm on a wide monitor instead of flinging each entry at
                  the nearest edge of the screen. */}
              <div className="mx-auto w-full max-w-[var(--content-max)]">
              {/* Phones and small tablets. Always expanded: with no hover there
                  is nothing to reveal the entry with, and a tap that only
                  unfolds text is a tap that reads as a dead end. */}
              <div className="md:hidden">
                <div className="grid grid-cols-2 gap-x-2">
                  <div className="flex flex-col gap-3 text-[12px] leading-relaxed">
                    {heading}

                    {view.credits && (
                      <p className="whitespace-pre-line text-muted">
                        {view.credits}
                      </p>
                    )}

                    {/* Sits on the column's own rhythm rather than being
                        pushed to the foot of it. Bottom-aligning it against the
                        cover made the gap above depend on how much the entry
                        had to say — 58px under one title, 130px under another —
                        so the plates marched at different heights down the
                        page. The same 12px under every one of them reads as a
                        set; the slack now falls under the plate, where it is
                        just the end of the block. */}
                    <div className="w-full">{control}</div>
                  </div>

                  <div
                    className="w-full"
                    style={{
                      aspectRatio: String(view.book.coverAspect ?? 0.66),
                      containerType: "inline-size",
                    }}
                  >
                    <BookCover
                      book={view.book}
                      title={view.title}
                      image={view.book.detailImage}
                      sizes="45vw"
                      // The first entry's cover is the largest paint on a
                      // phone. Hidden from `md` up, so it is raised in the
                      // queue rather than preloaded for every screen.
                      fetchPriority={index === 0 ? "high" : undefined}
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 items-start gap-x-2">
                  <FadedText>
                    <p
                      className="quote text-[15px] whitespace-pre-line"
                      style={{ color: QUOTE_COLOUR }}
                    >
                      {view.quote}
                    </p>
                  </FadedText>

                  <FadedText>
                    <p className="text-[15px] leading-relaxed">
                      {view.description}
                    </p>
                  </FadedText>
                </div>
              </div>

              {/* From `md`: the quote on its own until you open it, on the
                  same three tracks every product block uses. */}
              <div className="hidden w-full md:block">
                <div
                  className={`product-grid w-full ${
                    onLeft ? "" : "product-grid--mirrored"
                  }`}
                >
                  <button
                    type="button"
                    data-quote-slug={view.book.slug}
                    aria-expanded={isOpen}
                    aria-controls={
                      isOpen ? `details-${view.book.slug}` : undefined
                    }
                    onClick={() => setChosen(isOpen ? null : view.book.slug)}
                    style={{ gridArea: "lead" }}
                    // Buttons are centred by the UA stylesheet, which beats
                    // the alignment inherited from the block — so state it.
                    className={`quote max-w-[46ch] cursor-pointer text-[15px] whitespace-pre-line text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground md:text-[17px] ${
                      onLeft ? "text-start" : "justify-self-end text-end"
                    }`}
                  >
                    {view.quote}
                  </button>

                  {/* Opens alongside the quote, not beneath it — and only when
                      open, because the closed state is genuinely just the
                      quote. */}
                  {isOpen && (
                    <>
                      {/* The cover and the plate share one column: the price
                          sits under the thing it is the price of, and lands on
                          the same line as every other plate on this side. */}
                      <div
                        id={`details-${view.book.slug}`}
                        style={{ gridArea: "control" }}
                        className="flex w-full flex-col"
                      >
                        <div
                          className="w-full"
                          style={{
                            aspectRatio: String(view.book.coverAspect ?? 0.66),
                            containerType: "inline-size",
                          }}
                        >
                          <BookCover
                            book={view.book}
                            title={view.title}
                            image={view.book.detailImage}
                            sizes="(max-width: 768px) 60vw, 200px"
                          />
                        </div>

                        <div className="mt-4 w-full">{control}</div>
                      </div>

                      <div
                        style={{ gridArea: "text" }}
                        className="flex flex-col gap-3 text-[12px] leading-relaxed"
                      >
                        {heading}

                        <p className="text-muted">{view.description}</p>

                        {view.credits && (
                          <p className="whitespace-pre-line text-muted">
                            {view.credits}
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
              </div>
            </section>

            {afterEntry?.[view.book.slug]}
            </Fragment>
          );
        })}
      </div>

      {/* Cover that rides the pointer while a quote is hovered. */}
      <div
        ref={followerRef}
        aria-hidden
        className="pointer-events-none fixed top-0 left-0 z-50 w-40 will-change-transform"
        style={{ opacity: hovered ? 1 : 0 }}
      >
        {hovered && (
          <div
            className="w-full shadow-2xl"
            style={{
              aspectRatio: String(hovered.book.coverAspect ?? 0.66),
              containerType: "inline-size",
            }}
          >
            <BookCover book={hovered.book} title={hovered.title} />
          </div>
        )}
      </div>
    </>
  );
}
