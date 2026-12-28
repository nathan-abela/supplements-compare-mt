import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { useRef } from "react";

import { buttonVariants } from "#/components/ui/button";

import "./rest-day.css";

const SIDES = [-1, 1] as const;
const TUB = "M-6-28H6A8 8 0 0 1 14-20V-4A4 4 0 0 1 10 0H-10A4 4 0 0 1-14-4V-20A8 8 0 0 1-6-28Z";
const FOUR = "M-1 0V-8H-13V-17L-2-42H8.5V-16.5H13V-8H8.5V0ZM-1-16.5V-29.5L-6.6-16.5Z";
const LID_RIBS = [-9, -5, -1, 3, 7];
const Z = "M0-4H4L0 0H4";
/** Folded over his belly, inside the outline, so that he still reads as the 0. */
const ARMS = "M-12.4-14.5Q-12-7.6-5-7.4M12.4-14.5Q12-7.6 5-7.4";
const SNORES = [0, 1, 2];

/** How long he looks after a tap, since a finger leaves at once. */
const TAP_LOOK_MS = 1600;

const clamp = (value: number): number => Math.max(-1, Math.min(1, value));

/**
 * "Page not found" over a 404 whose 0 is the tub from the site's mark, asleep on his rest day. Under a pointer or a
 * finger he opens the eye on the side it came from, and watches it. In the drawing the floor is y 0 and up is negative.
 */
export function RestDay(): React.ReactNode {
  const face = useRef<SVGGElement>(null);
  const dozing = useRef(0);
  const watch = (event: React.PointerEvent): void => {
    const element = face.current;
    if (!element) return;
    clearTimeout(dozing.current);
    const box = element.getBoundingClientRect();
    const x = (event.clientX - box.left - box.width / 2) / (box.width * 1.5);
    const y = (event.clientY - box.top - box.height / 2) / (box.width * 1.5);
    element.dataset.peek ??= x < 0 ? "left" : "right";
    element.style.setProperty("--look-x", String(clamp(x)));
    element.style.setProperty("--look-y", String(clamp(y)));
  };
  const sleep = (event: React.PointerEvent): void => {
    clearTimeout(dozing.current);
    const delay = event.pointerType === "mouse" ? 0 : TAP_LOOK_MS;
    dozing.current = window.setTimeout(() => delete face.current?.dataset.peek, delay);
  };
  return (
    <section
      className="rest-frame"
      onPointerMove={watch}
      onPointerDown={watch}
      onPointerLeave={sleep}
    >
      <div className="rest-stage">
        <h1 className="rest-heading">Page not found</h1>
        <Link to="/" className={cn(buttonVariants(), "rest-back")}>
          Back home
        </Link>
        <svg viewBox="-72 -58 144 70" aria-hidden="true" className="rest-drawing">
          <defs>
            <Gradient id="rest-white" stops={["#ffffff", "#ffffff", "#cddcff"]} />
            <Gradient id="rest-red" stops={["#ff6a55", "#f0281e", "#b9130f"]} />
            <Gradient id="rest-yellow" stops={["#ffe066", "#ffc21a", "#d99000"]} />
            <Gradient id="rest-steel" stops={["#f4f7fd", "#aebbd6", "#6a7ba3"]} />
          </defs>
          <path d="M-22-4H22L27 5.6H-27Z" fill="#23b765" />
          <path d="M-27 5.6H27V7H-27Z" fill="#0f7a40" />
          {SIDES.map((side) => (
            <g key={side} transform={`translate(${side * 35} 0)`}>
              <ellipse cx="1" cy=".6" rx="16" ry="1.6" fill="#03103a" opacity=".4" />
              <Four />
            </g>
          ))}

          <ellipse cy="1" rx="17" ry="1.8" fill="#06391d" opacity=".5" />
          <g className="rest-sleeper">
            <g transform="scale(1.12)">
              <path d={TUB} fill="url(#rest-white)" />
              <g className="rest-lid">
                <Lid />
              </g>
              <g ref={face}>
                <g className="rest-shut-left">
                  <ShutEye d="M-6.4-18.4Q-4-15.8-1.6-18.4" />
                </g>
                <g className="rest-shut-right">
                  <ShutEye d="M1.6-18.4Q4-15.8 6.4-18.4" />
                </g>
                <g className="rest-open-left">
                  <Eye x={-4} />
                </g>
                <g className="rest-open-right">
                  <Eye x={4} />
                </g>
              </g>
              <path d={ARMS} fill="none" stroke="#bfd2fc" strokeWidth="3.6" strokeLinecap="round" />
              {SIDES.map((side) => (
                <g
                  key={side}
                  transform={`translate(${side * 2.9} -7.4) rotate(${side * 72}) scale(.86)`}
                >
                  <Hand />
                </g>
              ))}
            </g>
          </g>
          {SIDES.map((side) => (
            <g key={side} transform={`translate(${side * 8.4} 2.6) scale(${side * 1.1} 1.1)`}>
              <Shoe />
            </g>
          ))}

          <g className="rest-snores" transform="translate(14 -42)">
            {SNORES.map((index) => (
              <path
                key={index}
                d={Z}
                fill="none"
                stroke="#fff"
                strokeWidth="1.3"
                strokeLinejoin="round"
                strokeLinecap="round"
                className="rest-snore"
                style={{ "--turn": index } as React.CSSProperties}
              />
            ))}
          </g>

          <Whey />
          <Dumbbell />
          <Sign />
        </svg>
      </div>
    </section>
  );
}

function Gradient({ id, stops }: { id: string; stops: string[] }): React.ReactNode {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      {stops.map((colour, index) => (
        <stop key={index} offset={index / (stops.length - 1)} stopColor={colour} />
      ))}
    </linearGradient>
  );
}

function Four(): React.ReactNode {
  return (
    <>
      {[2.2, 1.65, 1.1, 0.55].map((depth) => (
        <path key={depth} d={FOUR} transform={`translate(${depth} 0)`} fill="#86a9f5" />
      ))}
      <path d={FOUR} fill="url(#rest-white)" />
    </>
  );
}

function Lid(): React.ReactNode {
  return (
    <>
      <rect x="-10" y="-36" width="20" height="6" rx="2" fill="#fff" />
      {LID_RIBS.map((x) => (
        <rect key={x} x={x} y="-36" width="2" height="6" fill="#1667ff" opacity=".2" />
      ))}
    </>
  );
}

function Eye({ x }: { x: number }): React.ReactNode {
  return (
    <>
      <rect x={x - 2} y="-20" width="4" height="8" rx="2" fill="#0a2a78" />
      <circle cx={x + 1} cy="-18" r=".75" fill="#fff" opacity=".9" />
    </>
  );
}

function ShutEye({ d }: { d: string }): React.ReactNode {
  return <path d={d} fill="none" stroke="#0a2a78" strokeWidth="2" strokeLinecap="round" />;
}

/** A trainer with its toe pointing right. */
function Shoe(): React.ReactNode {
  return (
    <>
      <path d="M-4.3-1C-4.3-4.2-2.6-5.6.2-5.6S5-4.2 5-1Z" fill="url(#rest-red)" />
      <path d="M-1.6-4H2.2M-1.9-2.8H2.5" stroke="#fff" strokeWidth=".6" strokeLinecap="round" />
      <rect x="-4.8" y="-1.4" width="10.2" height="1.9" rx=".9" fill="#fff" />
    </>
  );
}

function Hand(): React.ReactNode {
  return (
    <>
      <rect
        x="-3"
        y="-3"
        width="6"
        height="6"
        rx="2.7"
        fill="#fff"
        stroke="#7fa2f2"
        strokeWidth=".6"
      />
      <path d="M-1 .4V2.6M1 .4V2.6" stroke="#7fa2f2" strokeWidth=".55" strokeLinecap="round" />
      <rect x="-2.9" y="-4.6" width="5.8" height="2" rx=".8" fill="#f0281e" />
    </>
  );
}

function Whey(): React.ReactNode {
  return (
    <g transform="translate(-61 2)">
      <ellipse cy=".2" rx="9" ry="1.2" fill="#03103a" opacity=".4" />
      <rect x="-7.5" y="-17.5" width="15" height="17.5" rx="2.6" fill="#1b2036" />
      <rect x="-7.5" y="-13.2" width="15" height="8.6" fill="url(#rest-red)" />
      <rect x="-5.4" y="-16.4" width="1.6" height="15" rx=".8" fill="#fff" opacity=".22" />
      <rect x="-6.6" y="-21.6" width="13.2" height="4.4" rx="1.3" fill="url(#rest-steel)" />
      <text y="-7" textAnchor="middle" fill="#fff" className="rest-whey">
        WHEY
      </text>
    </g>
  );
}

function Dumbbell(): React.ReactNode {
  return (
    <g transform="translate(-58.5 8.6)">
      <ellipse cy=".3" rx="10" ry="1.2" fill="#03103a" opacity=".4" />
      <rect x="-5" y="-5.2" width="10" height="2.2" fill="url(#rest-steel)" />
      {SIDES.map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <rect x="3.4" y="-8.2" width="3" height="8.2" rx="1" fill="url(#rest-yellow)" />
          <rect x="6.6" y="-7" width="2.4" height="5.8" rx=".8" fill="url(#rest-yellow)" />
        </g>
      ))}
    </g>
  );
}

/** A folding floor sign, as put out by a cleaner. */
function Sign(): React.ReactNode {
  return (
    <g transform="translate(61.5 5.5)">
      <ellipse cy=".3" rx="10.5" ry="1.3" fill="#03103a" opacity=".4" />
      <path d="M-6-21H8L11-.6H7Z" fill="#b97a00" />
      <path d="M-6.4-22H6.4L9.4 0H-9.4Z" fill="url(#rest-yellow)" />
      <rect x="-2.6" y="-20.4" width="5.2" height="1.7" rx=".85" fill="#b97a00" />
      <text className="rest-sign" textAnchor="middle" fill="#0a2a78">
        <tspan x="0" y="-11">
          REST
        </tspan>
        <tspan x="0" y="-4.4">
          DAY
        </tspan>
      </text>
    </g>
  );
}
