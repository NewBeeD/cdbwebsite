"use client";

import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Banner, Button, Checkbox } from "@/components/ui";
import type { Box } from "@/lib/redaction";
import { saveRedaction, type SimpleState } from "../actions";

const MIN = 0.01;
const clamp = (n: number) => Math.min(1, Math.max(0, n));

/**
 * Draw black boxes over everything private on a receipt. Drag on the photo (finger or
 * mouse) to draw a box. With a keyboard: "Add a box", then arrow keys move the chosen box
 * and Shift + arrows change its size. What you see is what is saved: the server burns the
 * same boxes into a new copy of the original and never uses an image from the browser.
 */
export function RedactionTool({
  originalId,
  imageUrl,
  initialBoxes = [],
}: {
  originalId: string;
  imageUrl: string;
  initialBoxes?: Box[];
}) {
  const [state, action, pending] = useActionState<SimpleState, FormData>(saveRedaction, {});
  const [boxes, setBoxes] = useState<Box[]>(initialBoxes);
  const [selected, setSelected] = useState<number | null>(null);
  const [draft, setDraft] = useState<Box | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  // The box being drawn, read at pointer-up (state can lag a move behind).
  const drawing = useRef<Box | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  // Drawing needs the script: say when it is running (the page works out of order otherwise).
  const [ready, setReady] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- marks hydration once
  useEffect(() => setReady(true), []);

  function point(ev: PointerEvent<HTMLDivElement>) {
    const rect = frame.current!.getBoundingClientRect();
    return {
      x: clamp((ev.clientX - rect.left) / rect.width),
      y: clamp((ev.clientY - rect.top) / rect.height),
    };
  }

  function onDown(ev: PointerEvent<HTMLDivElement>) {
    if (ev.button !== 0) return;
    ev.preventDefault();
    frame.current!.setPointerCapture(ev.pointerId);
    start.current = point(ev);
    drawing.current = { ...start.current, w: 0, h: 0 };
    setDraft(drawing.current);
  }

  /** The box from where the pointer went down to where it is now. */
  function track(ev: PointerEvent<HTMLDivElement>): Box | null {
    const s = start.current;
    if (!s) return null;
    const p = point(ev);
    drawing.current = {
      x: Math.min(s.x, p.x),
      y: Math.min(s.y, p.y),
      w: Math.abs(p.x - s.x),
      h: Math.abs(p.y - s.y),
    };
    return drawing.current;
  }

  function onMove(ev: PointerEvent<HTMLDivElement>) {
    const box = track(ev);
    if (box) setDraft(box);
  }

  function onUp(ev: PointerEvent<HTMLDivElement>) {
    const box = start.current ? track(ev) : null;
    if (box && box.w >= MIN && box.h >= MIN) {
      setBoxes((b) => {
        setSelected(b.length);
        return [...b, box];
      });
    }
    start.current = null;
    drawing.current = null;
    setDraft(null);
  }

  function addBox() {
    setBoxes((b) => [...b, { x: 0.35, y: 0.45, w: 0.3, h: 0.1 }]);
    setSelected(boxes.length);
  }

  function onKey(ev: KeyboardEvent<HTMLDivElement>) {
    if (selected === null) return;
    const step = 0.01;
    const d = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }[ev.key as "ArrowLeft"];
    if (!d) return;
    ev.preventDefault();
    setBoxes((all) =>
      all.map((b, i) => {
        if (i !== selected) return b;
        if (ev.shiftKey) {
          return {
            ...b,
            w: Math.max(MIN, Math.min(1 - b.x, b.w + d[0])),
            h: Math.max(MIN, Math.min(1 - b.y, b.h + d[1])),
          };
        }
        return {
          ...b,
          x: clamp(Math.min(1 - b.w, b.x + d[0])),
          y: clamp(Math.min(1 - b.h, b.y + d[1])),
        };
      }),
    );
  }

  const shown = draft ? [...boxes, draft] : boxes;

  return (
    <form action={action} className="flex flex-col gap-5">
      {state.error ? <Banner variant="error" title={state.error} /> : null}
      <input type="hidden" name="originalId" value={originalId} />
      <input type="hidden" name="boxes" value={JSON.stringify(boxes)} />

      <div
        ref={frame}
        role="application"
        aria-label="Receipt photo. Drag to draw a black box. With a box chosen, arrow keys move it and Shift with arrow keys resizes it."
        tabIndex={0}
        onKeyDown={onKey}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => {
          start.current = null;
          drawing.current = null;
          setDraft(null);
        }}
        data-testid="redaction-frame"
        data-ready={ready ? "true" : undefined}
        className="relative w-full max-w-3xl cursor-crosshair touch-none border-2 border-ink select-none"
      >
        {/* The private original, shown to staff only, through the server. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageUrl} alt="" draggable={false} className="block h-auto w-full" />
        {shown.map((b, i) => (
          <div
            key={i}
            aria-hidden="true"
            className={
              i === selected
                ? "bg-black absolute outline-4 outline-offset-2 outline-[var(--c-action)]"
                : "bg-black absolute"
            }
            style={{
              left: `${b.x * 100}%`,
              top: `${b.y * 100}%`,
              width: `${b.w * 100}%`,
              height: `${b.h * 100}%`,
            }}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <p aria-live="polite" className="mr-2 font-semibold" data-testid="box-count">
          {boxes.length === 1 ? "1 box" : `${boxes.length} boxes`}
        </p>
        <Button type="button" variant="secondary" size="sm" onClick={addBox}>
          Add a box
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={!boxes.length}
          onClick={() => {
            setBoxes((b) => b.slice(0, -1));
            setSelected(null);
          }}
        >
          Undo last box
        </Button>
        <Button
          type="button"
          variant="quiet"
          size="sm"
          disabled={!boxes.length}
          onClick={() => {
            setBoxes([]);
            setSelected(null);
          }}
        >
          Clear all
        </Button>
      </div>
      {boxes.length ? (
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Choose a box to move or resize"
        >
          {boxes.map((_, i) => (
            <Button
              key={i}
              type="button"
              size="sm"
              variant={i === selected ? "primary" : "quiet"}
              aria-pressed={i === selected}
              onClick={() => {
                setSelected(i);
                frame.current?.focus();
              }}
            >
              Box {i + 1}
            </Button>
          ))}
        </div>
      ) : null}

      <Checkbox
        name="checked"
        value="yes"
        label="I checked the whole receipt"
        hint="Bank account numbers, ID numbers, personal phone numbers and home addresses are all covered. A business's own name, address and phone can stay."
        required
      />
      <Button type="submit" loading={pending} className="self-start">
        Save the redacted copy
      </Button>
    </form>
  );
}
