import { useState } from "react";
import type { CSSProperties } from "react";
import { useLanguage } from "@/hooks/use-language";
import { LANDING_COPY } from "./copy";

type HubId = "algiers" | "oran" | "constantine" | "ouargla" | "tamanrasset";

export function LandingWilayaMap() {
  const { lang } = useLanguage();
  const copy = LANDING_COPY[lang].map;
  const { t18, t19, t20, t21, t22, t23, t24, t25, t26, t27, t28, t29 } = copy;
  const [activeHub, setActiveHub] = useState<HubId>("algiers");

  const hubs: {
    id: HubId;
    code: string;
    name: string;
    sub: string;
    price: string;
    title: string;
    meta: string;
    home: string;
    desk: string;
  }[] = [
    {
      id: "algiers",
      code: "16",
      name: copy.t4,
      sub: copy.t5,
      price: copy.t6,
      title: copy.t31,
      meta: copy.t32,
      home: copy.t6,
      desk: copy.t33,
    },
    {
      id: "oran",
      code: "31",
      name: copy.t7,
      sub: copy.t8,
      price: copy.t9,
      title: copy.hubTitleOran,
      meta: copy.hubMetaOran,
      home: copy.t9,
      desk: copy.hubDesk350,
    },
    {
      id: "constantine",
      code: "25",
      name: copy.t10,
      sub: copy.t11,
      price: copy.t9,
      title: copy.hubTitleConstantine,
      meta: copy.hubMetaConstantine,
      home: copy.t9,
      desk: copy.hubDesk350,
    },
    {
      id: "ouargla",
      code: "30",
      name: copy.t12,
      sub: copy.t13,
      price: copy.t14,
      title: copy.hubTitleOuargla,
      meta: copy.hubMetaOuargla,
      home: copy.t14,
      desk: copy.hubDesk550,
    },
    {
      id: "tamanrasset",
      code: "11",
      name: copy.t15,
      sub: copy.t16,
      price: copy.t17,
      title: copy.hubTitleTamanrasset,
      meta: copy.hubMetaTamanrasset,
      home: copy.t17,
      desk: copy.hubDesk800,
    },
  ];
  const active = hubs.find((hub) => hub.id === activeHub) ?? hubs[0]!;

  return (
    <section id="wilaya-map" className="bg-white py-12 sm:py-20 px-4 sm:px-6">
      <div className="max-w-[1024px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        <div className="col-span-1 lg:col-span-5 flex flex-col gap-4 sm:gap-5 min-w-0">
          <div className="flex flex-col gap-2.5">
            <span className="self-start inline-flex items-center gap-2 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 px-3 sm:px-3.5 py-1 text-[11px] sm:text-[12px] font-bold text-[#047857] max-w-full text-start">
              <span className="w-2 h-2 rounded-full bg-[#10B981] shrink-0" />
              <span>{copy.t1}</span>
            </span>
            <h2 className="font-display text-[24px] sm:text-[32px] leading-[1.2] font-bold tracking-tight text-on-surface">
              {copy.t2}
            </h2>
            <p className="text-[14px] sm:text-[15px] text-on-surface-variant leading-relaxed">
              {copy.t3}
            </p>
          </div>
          <div className="flex flex-col gap-2" id="wilayaHubList">
            {hubs.map((hub) => {
              const isActive = hub.id === activeHub;
              return (
                <button
                  key={hub.id}
                  type="button"
                  data-hub={hub.id}
                  onClick={() => setActiveHub(hub.id)}
                  aria-pressed={isActive}
                  className={`wilaya-hub-btn cursor-pointer w-full rounded-2xl px-3 sm:px-4 py-2.5 sm:py-3 flex items-center justify-between gap-2 transition-all ${isActive ? "bg-[#ECFDF5] border border-[#10B981]/50 shadow-2xs" : "bg-[#F5F5F7] hover:bg-[#ECFDF5]/60 border border-black/[0.06]"}`}
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-xl font-mono text-[12px] font-bold flex items-center justify-center shrink-0 ${isActive ? "bg-[#047857] text-white" : "bg-white text-on-surface border border-black/10"}`}
                    >
                      {hub.code}
                    </span>
                    <div className="text-start min-w-0">
                      <div className="font-headline text-[13px] sm:text-[14px] font-bold text-on-surface">
                        {hub.name}
                      </div>
                      <div className="text-[11px] text-on-surface-variant">{hub.sub}</div>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-[11px] sm:text-[12px] font-bold bg-white rounded-full px-2.5 py-1 shrink-0 ${isActive ? "text-[#047857] border border-[#10B981]/25" : "text-on-surface border border-black/10"}`}
                  >
                    {hub.price}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="col-span-1 lg:col-span-7 min-w-0">
          <div className="relative rounded-[20px] sm:rounded-[28px] bg-linear-to-br from-[#F4FBF8] via-[#ECFDF5] to-[#D1FAE5]/65 border border-[#10B981]/25 shadow-lg overflow-hidden lg:h-[470px]">
            <svg
              viewBox="0 0 680 460"
              className="block w-full h-auto lg:h-full"
              role="img"
              aria-label={t18}
            >
              <defs>
                <pattern id="appleMapDots" width="20" height="20" patternUnits="userSpaceOnUse">
                  <circle cx="2" cy="2" r="1" fill="#047857" opacity="0.14"></circle>
                </pattern>
                <linearGradient id="dzSurfaceGrad" x1="15%" y1="0%" x2="85%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF"></stop>
                  <stop offset="52%" stopColor="#D1FAE5"></stop>
                  <stop offset="100%" stopColor="#A7F3D0"></stop>
                </linearGradient>
                <filter id="dzShadow" x="-15%" y="-15%" width="130%" height="140%">
                  <feDropShadow
                    dx="0"
                    dy="14"
                    stdDeviation="12"
                    floodColor="#064E3B"
                    floodOpacity="0.16"
                  ></feDropShadow>
                </filter>
              </defs>
              <rect width="680" height="460" fill="url(#appleMapDots)"></rect>
              <ellipse cx="340" cy="215" rx="220" ry="155" fill="#10B981" opacity="0.08"></ellipse>
              <path
                d="M 272 56 L 308 44 L 348 30 L 385 26 L 428 25 L 492 23 L 488 52 L 474 90 L 512 150 L 520 190 L 526 248 L 560 278 L 512 322 L 438 356 L 388 345 L 340 320 L 226 250 L 148 206 L 148 198 L 212 164 L 252 145 L 296 115 L 288 68 Z"
                transform="translate(0, 8)"
                fill="#047857"
                opacity="0.88"
                stroke="#065F46"
                strokeWidth="1.5"
                strokeLinejoin="round"
              ></path>
              <path
                d="M 272 56 L 308 44 L 348 30 L 385 26 L 428 25 L 492 23 L 488 52 L 474 90 L 512 150 L 520 190 L 526 248 L 560 278 L 512 322 L 438 356 L 388 345 L 340 320 L 226 250 L 148 206 L 148 198 L 212 164 L 252 145 L 296 115 L 288 68 Z"
                filter="url(#dzShadow)"
                fill="url(#dzSurfaceGrad)"
                stroke="#059669"
                strokeWidth="2"
                strokeLinejoin="round"
              ></path>
              <g fill="none" stroke="#059669" strokeWidth="1" strokeDasharray="3 4" opacity="0.28">
                <path d="M 285 95 Q 365 82 475 88"></path>
                <path d="M 248 158 Q 365 142 505 155"></path>
                <path d="M 235 232 Q 365 210 520 225"></path>
              </g>
              <g fill="none" strokeLinecap="round">
                <path
                  d="M 384 34 Q 332 10 294 56"
                  stroke="#10B981"
                  strokeWidth="2.2"
                  strokeOpacity="0.32"
                ></path>
                <path
                  className="dz-route-dash"
                  d="M 384 34 Q 332 10 294 56"
                  stroke="#047857"
                  strokeWidth="1.6"
                  strokeDasharray="5 6"
                ></path>
                <path
                  d="M 384 34 Q 422 10 452 44"
                  stroke="#10B981"
                  strokeWidth="2.2"
                  strokeOpacity="0.32"
                ></path>
                <path
                  className="dz-route-dash"
                  d="M 384 34 Q 422 10 452 44"
                  stroke="#047857"
                  strokeWidth="1.6"
                  strokeDasharray="5 6"
                ></path>
                <path
                  d="M 452 44 Q 468 32 480 32"
                  stroke="#10B981"
                  strokeWidth="2"
                  strokeOpacity="0.3"
                ></path>
                <path
                  className="dz-route-dash"
                  d="M 452 44 Q 468 32 480 32"
                  stroke="#059669"
                  strokeWidth="1.4"
                  strokeDasharray="4 5"
                ></path>
                <path
                  d="M 294 56 Q 272 64 268 72"
                  stroke="#10B981"
                  strokeWidth="2"
                  strokeOpacity="0.3"
                ></path>
                <path
                  d="M 268 72 Q 245 112 232 152"
                  stroke="#10B981"
                  strokeWidth="2.2"
                  strokeOpacity="0.32"
                ></path>
                <path
                  className="dz-route-dash"
                  d="M 268 72 Q 245 112 232 152"
                  stroke="#047857"
                  strokeWidth="1.5"
                  strokeDasharray="5 6"
                ></path>
                <path
                  d="M 232 152 Q 200 170 178 198"
                  stroke="#10B981"
                  strokeWidth="2.2"
                  strokeOpacity="0.32"
                ></path>
                <path
                  className="dz-route-dash"
                  d="M 232 152 Q 200 170 178 198"
                  stroke="#047857"
                  strokeWidth="1.5"
                  strokeDasharray="5 6"
                ></path>
                <path
                  d="M 178 198 Q 238 228 295 225"
                  stroke="#10B981"
                  strokeWidth="2.2"
                  strokeOpacity="0.32"
                ></path>
                <path
                  className="dz-route-dash"
                  d="M 178 198 Q 238 228 295 225"
                  stroke="#047857"
                  strokeWidth="1.5"
                  strokeDasharray="5 6"
                ></path>
                <path
                  d="M 384 34 Q 368 62 358 86"
                  stroke="#10B981"
                  strokeWidth="2.2"
                  strokeOpacity="0.32"
                ></path>
                <path
                  className="dz-route-dash"
                  d="M 384 34 Q 368 62 358 86"
                  stroke="#047857"
                  strokeWidth="1.5"
                  strokeDasharray="5 6"
                ></path>
                <path
                  d="M 358 86 Q 355 114 362 138"
                  stroke="#10B981"
                  strokeWidth="2.2"
                  strokeOpacity="0.32"
                ></path>
                <path
                  className="dz-route-dash"
                  d="M 358 86 Q 355 114 362 138"
                  stroke="#047857"
                  strokeWidth="1.5"
                  strokeDasharray="5 6"
                ></path>
                <path
                  d="M 362 138 Q 325 182 295 225"
                  stroke="#10B981"
                  strokeWidth="2"
                  strokeOpacity="0.3"
                ></path>
                <path
                  className="dz-route-dash"
                  d="M 362 138 Q 325 182 295 225"
                  stroke="#059669"
                  strokeWidth="1.4"
                  strokeDasharray="4 6"
                ></path>
                <path
                  d="M 295 225 Q 368 274 436 298"
                  stroke="#10B981"
                  strokeWidth="2.2"
                  strokeOpacity="0.32"
                ></path>
                <path
                  className="dz-route-dash"
                  d="M 295 225 Q 368 274 436 298"
                  stroke="#047857"
                  strokeWidth="1.6"
                  strokeDasharray="5 6"
                ></path>
                <path
                  d="M 384 34 Q 430 85 432 145"
                  stroke="#10B981"
                  strokeWidth="2.2"
                  strokeOpacity="0.32"
                ></path>
                <path
                  className="dz-route-dash"
                  d="M 384 34 Q 430 85 432 145"
                  stroke="#047857"
                  strokeWidth="1.5"
                  strokeDasharray="5 6"
                ></path>
                <path
                  d="M 452 44 Q 465 95 432 145"
                  stroke="#10B981"
                  strokeWidth="2"
                  strokeOpacity="0.3"
                ></path>
                <path
                  className="dz-route-dash"
                  d="M 452 44 Q 465 95 432 145"
                  stroke="#059669"
                  strokeWidth="1.4"
                  strokeDasharray="4 6"
                ></path>
                <path
                  d="M 362 138 Q 398 134 432 145"
                  stroke="#34D399"
                  strokeWidth="2"
                  strokeOpacity="0.35"
                ></path>
                <path
                  d="M 432 145 Q 486 196 515 255"
                  stroke="#10B981"
                  strokeWidth="2.2"
                  strokeOpacity="0.32"
                ></path>
                <path
                  className="dz-route-dash"
                  d="M 432 145 Q 486 196 515 255"
                  stroke="#047857"
                  strokeWidth="1.5"
                  strokeDasharray="5 6"
                ></path>
                <path
                  d="M 515 255 Q 482 288 436 298"
                  stroke="#10B981"
                  strokeWidth="2.2"
                  strokeOpacity="0.32"
                ></path>
                <path
                  className="dz-route-dash"
                  d="M 515 255 Q 482 288 436 298"
                  stroke="#047857"
                  strokeWidth="1.5"
                  strokeDasharray="5 6"
                ></path>
                <path
                  d="M 432 145 Q 456 225 436 298"
                  stroke="#10B981"
                  strokeWidth="2.2"
                  strokeOpacity="0.32"
                ></path>
                <path
                  className="dz-route-dash"
                  d="M 432 145 Q 456 225 436 298"
                  stroke="#047857"
                  strokeWidth="1.6"
                  strokeDasharray="5 6"
                ></path>
                <path
                  d="M 294 56 Q 320 105 362 138"
                  stroke="#34D399"
                  strokeWidth="1.8"
                  strokeOpacity="0.32"
                ></path>
              </g>
              <g fill="#059669" stroke="#FFFFFF" strokeWidth="1.5">
                <circle cx="268" cy="72" r="4"></circle>
                <circle cx="232" cy="152" r="4.5"></circle>
                <circle cx="178" cy="198" r="4.5"></circle>
                <circle cx="295" cy="225" r="4.5"></circle>
                <circle cx="358" cy="86" r="4"></circle>
                <circle cx="362" cy="138" r="4.5"></circle>
                <circle cx="480" cy="32" r="4"></circle>
                <circle cx="515" cy="255" r="4.5"></circle>
              </g>
              <g fill="#065F46" fontSize="8.5" fontWeight="700" opacity="0.82">
                <text x="218" y="148" textAnchor="end">
                  {t19}
                </text>
                <text x="174" y="214" textAnchor="middle">
                  {t20}
                </text>
                <text x="284" y="236" textAnchor="end">
                  {t21}
                </text>
                <text x="348" y="141" textAnchor="end">
                  {t22}
                </text>
                <text x="524" y="258" textAnchor="start">
                  {t23}
                </text>
                <text x="488" y="27" textAnchor="start">
                  {t24}
                </text>
              </g>
              <g
                className="dz-parcel"
                style={
                  {
                    offsetPath: "path('M 384 34 Q 332 10 294 56')",
                    "--dur": "2.2s",
                    "--delay": "-0.3s",
                  } as CSSProperties
                }
              >
                <rect
                  x="-11"
                  y="-11"
                  width="22"
                  height="22"
                  rx="7"
                  fill="#059669"
                  opacity="0.10"
                ></rect>
                <rect
                  x="-9"
                  y="-9"
                  width="18"
                  height="18"
                  rx="5"
                  fill="#059669"
                  opacity="0.16"
                ></rect>
                <rect
                  x="-6.5"
                  y="-6.5"
                  width="13"
                  height="13"
                  rx="3.5"
                  fill="#047857"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                ></rect>
                <path
                  d="M -2.5 0 L 2.5 0 M 0 -2.5 L 0 2.5"
                  stroke="#6EE7B7"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                ></path>
              </g>
              <g
                className="dz-parcel-dot"
                style={
                  {
                    offsetPath: "path('M 294 56 Q 340 48 384 34')",
                    "--dur": "2.5s",
                    "--delay": "-1.4s",
                  } as CSSProperties
                }
              >
                <circle r="10" fill="#059669" opacity="0.12"></circle>
                <circle r="7" fill="#059669" opacity="0.18"></circle>
                <circle r="4.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.5"></circle>
              </g>
              <g
                className="dz-parcel"
                style={
                  {
                    offsetPath: "path('M 384 34 Q 422 10 452 44')",
                    "--dur": "2.0s",
                    "--delay": "-0.8s",
                  } as CSSProperties
                }
              >
                <rect
                  x="-11"
                  y="-11"
                  width="22"
                  height="22"
                  rx="7"
                  fill="#059669"
                  opacity="0.10"
                ></rect>
                <rect
                  x="-9"
                  y="-9"
                  width="18"
                  height="18"
                  rx="5"
                  fill="#059669"
                  opacity="0.16"
                ></rect>
                <rect
                  x="-6.5"
                  y="-6.5"
                  width="13"
                  height="13"
                  rx="3.5"
                  fill="#047857"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                ></rect>
                <path
                  d="M -2.5 0 L 2.5 0 M 0 -2.5 L 0 2.5"
                  stroke="#6EE7B7"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                ></path>
              </g>
              <g
                className="dz-parcel-dot"
                style={
                  {
                    offsetPath: "path('M 452 44 Q 468 32 480 32')",
                    "--dur": "1.7s",
                    "--delay": "-0.5s",
                  } as CSSProperties
                }
              >
                <circle r="10" fill="#059669" opacity="0.12"></circle>
                <circle r="7" fill="#059669" opacity="0.18"></circle>
                <circle r="4.5" fill="#059669" stroke="#FFFFFF" strokeWidth="1.5"></circle>
              </g>
              <g
                className="dz-parcel"
                style={
                  {
                    offsetPath: "path('M 268 72 Q 245 112 232 152')",
                    "--dur": "2.4s",
                    "--delay": "-0.6s",
                  } as CSSProperties
                }
              >
                <rect
                  x="-11"
                  y="-11"
                  width="22"
                  height="22"
                  rx="7"
                  fill="#059669"
                  opacity="0.10"
                ></rect>
                <rect
                  x="-9"
                  y="-9"
                  width="18"
                  height="18"
                  rx="5"
                  fill="#059669"
                  opacity="0.16"
                ></rect>
                <rect
                  x="-6.5"
                  y="-6.5"
                  width="13"
                  height="13"
                  rx="3.5"
                  fill="#047857"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                ></rect>
                <path
                  d="M -2.5 0 L 2.5 0 M 0 -2.5 L 0 2.5"
                  stroke="#6EE7B7"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                ></path>
              </g>
              <g
                className="dz-parcel-dot"
                style={
                  {
                    offsetPath: "path('M 268 72 Q 245 112 232 152')",
                    "--dur": "2.4s",
                    "--delay": "-1.8s",
                  } as CSSProperties
                }
              >
                <circle r="10" fill="#059669" opacity="0.12"></circle>
                <circle r="7" fill="#059669" opacity="0.18"></circle>
                <circle r="4.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.5"></circle>
              </g>
              <g
                className="dz-parcel"
                style={
                  {
                    offsetPath: "path('M 232 152 Q 200 170 178 198')",
                    "--dur": "2.3s",
                    "--delay": "-0.9s",
                  } as CSSProperties
                }
              >
                <rect
                  x="-11"
                  y="-11"
                  width="22"
                  height="22"
                  rx="7"
                  fill="#059669"
                  opacity="0.10"
                ></rect>
                <rect
                  x="-9"
                  y="-9"
                  width="18"
                  height="18"
                  rx="5"
                  fill="#059669"
                  opacity="0.16"
                ></rect>
                <rect
                  x="-6.5"
                  y="-6.5"
                  width="13"
                  height="13"
                  rx="3.5"
                  fill="#059669"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                ></rect>
                <path
                  d="M -2.5 0 L 2.5 0 M 0 -2.5 L 0 2.5"
                  stroke="#D1FAE5"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                ></path>
              </g>
              <g
                className="dz-parcel-dot"
                style={
                  {
                    offsetPath: "path('M 232 152 Q 200 170 178 198')",
                    "--dur": "2.3s",
                    "--delay": "-2.0s",
                  } as CSSProperties
                }
              >
                <circle r="10" fill="#059669" opacity="0.12"></circle>
                <circle r="7" fill="#059669" opacity="0.18"></circle>
                <circle r="4.5" fill="#047857" stroke="#FFFFFF" strokeWidth="1.5"></circle>
              </g>
              <g
                className="dz-parcel"
                style={
                  {
                    offsetPath: "path('M 178 198 Q 238 228 295 225')",
                    "--dur": "2.7s",
                    "--delay": "-0.4s",
                  } as CSSProperties
                }
              >
                <rect
                  x="-11"
                  y="-11"
                  width="22"
                  height="22"
                  rx="7"
                  fill="#059669"
                  opacity="0.10"
                ></rect>
                <rect
                  x="-9"
                  y="-9"
                  width="18"
                  height="18"
                  rx="5"
                  fill="#059669"
                  opacity="0.16"
                ></rect>
                <rect
                  x="-6.5"
                  y="-6.5"
                  width="13"
                  height="13"
                  rx="3.5"
                  fill="#047857"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                ></rect>
                <path
                  d="M -2.5 0 L 2.5 0 M 0 -2.5 L 0 2.5"
                  stroke="#6EE7B7"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                ></path>
              </g>
              <g
                className="dz-parcel-dot"
                style={
                  {
                    offsetPath: "path('M 178 198 Q 238 228 295 225')",
                    "--dur": "2.7s",
                    "--delay": "-1.7s",
                  } as CSSProperties
                }
              >
                <circle r="10" fill="#059669" opacity="0.12"></circle>
                <circle r="7" fill="#059669" opacity="0.18"></circle>
                <circle r="4.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.5"></circle>
              </g>
              <g
                className="dz-parcel-dot"
                style={
                  {
                    offsetPath: "path('M 384 34 Q 368 62 358 86')",
                    "--dur": "1.9s",
                    "--delay": "-0.2s",
                  } as CSSProperties
                }
              >
                <circle r="10" fill="#059669" opacity="0.12"></circle>
                <circle r="7" fill="#059669" opacity="0.18"></circle>
                <circle r="4.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.5"></circle>
              </g>
              <g
                className="dz-parcel"
                style={
                  {
                    offsetPath: "path('M 358 86 Q 355 114 362 138')",
                    "--dur": "2.0s",
                    "--delay": "-1.0s",
                  } as CSSProperties
                }
              >
                <rect
                  x="-11"
                  y="-11"
                  width="22"
                  height="22"
                  rx="7"
                  fill="#059669"
                  opacity="0.10"
                ></rect>
                <rect
                  x="-9"
                  y="-9"
                  width="18"
                  height="18"
                  rx="5"
                  fill="#059669"
                  opacity="0.16"
                ></rect>
                <rect
                  x="-6"
                  y="-6"
                  width="12"
                  height="12"
                  rx="3.5"
                  fill="#059669"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                ></rect>
              </g>
              <g
                className="dz-parcel"
                style={
                  {
                    offsetPath: "path('M 362 138 Q 325 182 295 225')",
                    "--dur": "2.6s",
                    "--delay": "-1.2s",
                  } as CSSProperties
                }
              >
                <rect
                  x="-11"
                  y="-11"
                  width="22"
                  height="22"
                  rx="7"
                  fill="#059669"
                  opacity="0.10"
                ></rect>
                <rect
                  x="-9"
                  y="-9"
                  width="18"
                  height="18"
                  rx="5"
                  fill="#059669"
                  opacity="0.16"
                ></rect>
                <rect
                  x="-6.5"
                  y="-6.5"
                  width="13"
                  height="13"
                  rx="3.5"
                  fill="#047857"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                ></rect>
                <path
                  d="M -2.5 0 L 2.5 0 M 0 -2.5 L 0 2.5"
                  stroke="#6EE7B7"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                ></path>
              </g>
              <g
                className="dz-parcel"
                style={
                  {
                    offsetPath: "path('M 295 225 Q 368 274 436 298')",
                    "--dur": "3.0s",
                    "--delay": "-0.5s",
                  } as CSSProperties
                }
              >
                <rect
                  x="-11"
                  y="-11"
                  width="22"
                  height="22"
                  rx="7"
                  fill="#059669"
                  opacity="0.10"
                ></rect>
                <rect
                  x="-9"
                  y="-9"
                  width="18"
                  height="18"
                  rx="5"
                  fill="#059669"
                  opacity="0.16"
                ></rect>
                <rect
                  x="-6.5"
                  y="-6.5"
                  width="13"
                  height="13"
                  rx="3.5"
                  fill="#047857"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                ></rect>
                <path
                  d="M -2.5 0 L 2.5 0 M 0 -2.5 L 0 2.5"
                  stroke="#6EE7B7"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                ></path>
              </g>
              <g
                className="dz-parcel-dot"
                style={
                  {
                    offsetPath: "path('M 295 225 Q 368 274 436 298')",
                    "--dur": "3.0s",
                    "--delay": "-2.0s",
                  } as CSSProperties
                }
              >
                <circle r="10" fill="#059669" opacity="0.12"></circle>
                <circle r="7" fill="#059669" opacity="0.18"></circle>
                <circle r="4.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.5"></circle>
              </g>
              <g
                className="dz-parcel"
                style={
                  {
                    offsetPath: "path('M 384 34 Q 430 85 432 145')",
                    "--dur": "2.6s",
                    "--delay": "-1.1s",
                  } as CSSProperties
                }
              >
                <rect
                  x="-11"
                  y="-11"
                  width="22"
                  height="22"
                  rx="7"
                  fill="#059669"
                  opacity="0.10"
                ></rect>
                <rect
                  x="-9"
                  y="-9"
                  width="18"
                  height="18"
                  rx="5"
                  fill="#059669"
                  opacity="0.16"
                ></rect>
                <rect
                  x="-6.5"
                  y="-6.5"
                  width="13"
                  height="13"
                  rx="3.5"
                  fill="#047857"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                ></rect>
                <path
                  d="M -2.5 0 L 2.5 0 M 0 -2.5 L 0 2.5"
                  stroke="#6EE7B7"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                ></path>
              </g>
              <g
                className="dz-parcel-dot"
                style={
                  {
                    offsetPath: "path('M 452 44 Q 465 95 432 145')",
                    "--dur": "2.5s",
                    "--delay": "-0.7s",
                  } as CSSProperties
                }
              >
                <circle r="10" fill="#059669" opacity="0.12"></circle>
                <circle r="7" fill="#059669" opacity="0.18"></circle>
                <circle r="4.5" fill="#059669" stroke="#FFFFFF" strokeWidth="1.5"></circle>
              </g>
              <g
                className="dz-parcel-dot"
                style={
                  {
                    offsetPath: "path('M 362 138 Q 398 134 432 145')",
                    "--dur": "1.9s",
                    "--delay": "-0.4s",
                  } as CSSProperties
                }
              >
                <circle r="10" fill="#059669" opacity="0.12"></circle>
                <circle r="7" fill="#059669" opacity="0.18"></circle>
                <circle r="4.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.5"></circle>
              </g>
              <g
                className="dz-parcel"
                style={
                  {
                    offsetPath: "path('M 432 145 Q 486 196 515 255')",
                    "--dur": "2.8s",
                    "--delay": "-0.6s",
                  } as CSSProperties
                }
              >
                <rect
                  x="-11"
                  y="-11"
                  width="22"
                  height="22"
                  rx="7"
                  fill="#059669"
                  opacity="0.10"
                ></rect>
                <rect
                  x="-9"
                  y="-9"
                  width="18"
                  height="18"
                  rx="5"
                  fill="#059669"
                  opacity="0.16"
                ></rect>
                <rect
                  x="-6.5"
                  y="-6.5"
                  width="13"
                  height="13"
                  rx="3.5"
                  fill="#059669"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                ></rect>
                <path
                  d="M -2.5 0 L 2.5 0 M 0 -2.5 L 0 2.5"
                  stroke="#D1FAE5"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                ></path>
              </g>
              <g
                className="dz-parcel-dot"
                style={
                  {
                    offsetPath: "path('M 432 145 Q 486 196 515 255')",
                    "--dur": "2.8s",
                    "--delay": "-2.0s",
                  } as CSSProperties
                }
              >
                <circle r="10" fill="#059669" opacity="0.12"></circle>
                <circle r="7" fill="#059669" opacity="0.18"></circle>
                <circle r="4.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.5"></circle>
              </g>
              <g
                className="dz-parcel-dot"
                style={
                  {
                    offsetPath: "path('M 515 255 Q 482 288 436 298')",
                    "--dur": "2.1s",
                    "--delay": "-0.9s",
                  } as CSSProperties
                }
              >
                <circle r="10" fill="#059669" opacity="0.12"></circle>
                <circle r="7" fill="#059669" opacity="0.18"></circle>
                <circle r="4.5" fill="#047857" stroke="#FFFFFF" strokeWidth="1.5"></circle>
              </g>
              <g
                className="dz-parcel"
                style={
                  {
                    offsetPath: "path('M 432 145 Q 456 225 436 298')",
                    "--dur": "3.1s",
                    "--delay": "-1.5s",
                  } as CSSProperties
                }
              >
                <rect
                  x="-11"
                  y="-11"
                  width="22"
                  height="22"
                  rx="7"
                  fill="#059669"
                  opacity="0.10"
                ></rect>
                <rect
                  x="-9"
                  y="-9"
                  width="18"
                  height="18"
                  rx="5"
                  fill="#059669"
                  opacity="0.16"
                ></rect>
                <rect
                  x="-6.5"
                  y="-6.5"
                  width="13"
                  height="13"
                  rx="3.5"
                  fill="#047857"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                ></rect>
                <path
                  d="M -2.5 0 L 2.5 0 M 0 -2.5 L 0 2.5"
                  stroke="#6EE7B7"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                ></path>
              </g>
              <g
                className="dz-parcel-dot"
                style={
                  {
                    offsetPath: "path('M 432 145 Q 456 225 436 298')",
                    "--dur": "3.1s",
                    "--delay": "-0.2s",
                  } as CSSProperties
                }
              >
                <circle r="10" fill="#059669" opacity="0.12"></circle>
                <circle r="7" fill="#059669" opacity="0.18"></circle>
                <circle r="4.5" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.5"></circle>
              </g>
              <g
                className="dz-parcel-dot"
                style={
                  {
                    offsetPath: "path('M 294 56 Q 320 105 362 138')",
                    "--dur": "2.4s",
                    "--delay": "-1.3s",
                  } as CSSProperties
                }
              >
                <circle r="10" fill="#059669" opacity="0.12"></circle>
                <circle r="7" fill="#059669" opacity="0.18"></circle>
                <circle r="4.5" fill="#059669" stroke="#FFFFFF" strokeWidth="1.5"></circle>
              </g>
              <g
                data-pin="algiers"
                transform="translate(384, 34)"
                onClick={() => setActiveHub("algiers")}
                className={`wilaya-map-pin cursor-pointer${activeHub === "algiers" ? " is-active" : ""}`}
              >
                <circle
                  r="15"
                  fill="#10B981"
                  className="dz-pin-pulse"
                  style={
                    {
                      "--pin-dur": "2.2s",
                      "--pin-op-from": "0.35",
                      "--pin-op-to": "0.05",
                    } as CSSProperties
                  }
                ></circle>
                <circle r="7.5" fill="#047857" stroke="#FFFFFF" strokeWidth="2.5"></circle>
                <g transform="translate(0, -18)">
                  <rect x="-36" y="-12" width="72" height="20" rx="10" fill="#064E3B"></rect>
                  <text
                    x="0"
                    y="2"
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="10.5"
                    fontWeight="700"
                  >
                    {t25}
                  </text>
                </g>
              </g>
              <g
                data-pin="oran"
                transform="translate(294, 56)"
                onClick={() => setActiveHub("oran")}
                className={`wilaya-map-pin cursor-pointer${activeHub === "oran" ? " is-active" : ""}`}
              >
                <circle
                  r="12"
                  fill="#10B981"
                  className="dz-pin-pulse"
                  style={{ "--pin-dur": "2.6s" } as CSSProperties}
                ></circle>
                <circle r="6" fill="#059669" stroke="#FFFFFF" strokeWidth="2"></circle>
                <g transform="translate(-44, -2)">
                  <rect
                    x="-34"
                    y="-10"
                    width="68"
                    height="19"
                    rx="9.5"
                    fill="#FFFFFF"
                    stroke="#10B981"
                    strokeOpacity="0.4"
                  ></rect>
                  <text
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fill="#064E3B"
                    fontSize="10"
                    fontWeight="700"
                  >
                    {t26}
                  </text>
                </g>
              </g>
              <g
                data-pin="constantine"
                transform="translate(452, 44)"
                onClick={() => setActiveHub("constantine")}
                className={`wilaya-map-pin cursor-pointer${activeHub === "constantine" ? " is-active" : ""}`}
              >
                <circle
                  r="12"
                  fill="#10B981"
                  className="dz-pin-pulse"
                  style={{ "--pin-dur": "2.4s" } as CSSProperties}
                ></circle>
                <circle r="6" fill="#059669" stroke="#FFFFFF" strokeWidth="2"></circle>
                <g transform="translate(48, -2)">
                  <rect
                    x="-38"
                    y="-10"
                    width="76"
                    height="19"
                    rx="9.5"
                    fill="#FFFFFF"
                    stroke="#10B981"
                    strokeOpacity="0.4"
                  ></rect>
                  <text
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fill="#064E3B"
                    fontSize="10"
                    fontWeight="700"
                  >
                    {t27}
                  </text>
                </g>
              </g>
              <g
                data-pin="ouargla"
                transform="translate(432, 145)"
                onClick={() => setActiveHub("ouargla")}
                className={`wilaya-map-pin cursor-pointer${activeHub === "ouargla" ? " is-active" : ""}`}
              >
                <circle
                  r="12"
                  fill="#10B981"
                  className="dz-pin-pulse"
                  style={{ "--pin-dur": "2.8s" } as CSSProperties}
                ></circle>
                <circle r="6" fill="#059669" stroke="#FFFFFF" strokeWidth="2"></circle>
                <g transform="translate(44, 0)">
                  <rect
                    x="-34"
                    y="-10"
                    width="68"
                    height="19"
                    rx="9.5"
                    fill="#FFFFFF"
                    stroke="#10B981"
                    strokeOpacity="0.4"
                  ></rect>
                  <text
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fill="#064E3B"
                    fontSize="10"
                    fontWeight="700"
                  >
                    {t28}
                  </text>
                </g>
              </g>
              <g
                data-pin="tamanrasset"
                transform="translate(436, 298)"
                onClick={() => setActiveHub("tamanrasset")}
                className={`wilaya-map-pin cursor-pointer${activeHub === "tamanrasset" ? " is-active" : ""}`}
              >
                <circle
                  r="12"
                  fill="#10B981"
                  className="dz-pin-pulse"
                  style={{ "--pin-dur": "3s" } as CSSProperties}
                ></circle>
                <circle r="6" fill="#059669" stroke="#FFFFFF" strokeWidth="2"></circle>
                <g transform="translate(48, 0)">
                  <rect
                    x="-38"
                    y="-10"
                    width="76"
                    height="19"
                    rx="9.5"
                    fill="#FFFFFF"
                    stroke="#10B981"
                    strokeOpacity="0.4"
                  ></rect>
                  <text
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fill="#064E3B"
                    fontSize="10"
                    fontWeight="700"
                  >
                    {t29}
                  </text>
                </g>
              </g>
            </svg>
            <div className="absolute top-3 inset-x-3 sm:inset-x-auto sm:top-4 sm:right-4 rounded-full bg-white/95 backdrop-blur-md border border-[#10B981]/25 px-3 sm:px-3.5 py-1.5 shadow-sm flex items-center justify-center sm:justify-start gap-2">
              <span className="w-2 h-2 rounded-full bg-[#10B981] shrink-0" />
              <span className="text-[10px] sm:text-[12px] font-bold text-on-surface">
                {copy.t30}
              </span>
            </div>
            <div className="mx-3 mb-3 sm:mx-4 sm:mb-4 rounded-2xl bg-white/95 backdrop-blur-xl border border-black/[0.06] p-3 sm:p-4 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 lg:absolute lg:bottom-4 lg:inset-x-4 lg:m-0">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#047857] text-white flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]">local_shipping</span>
                </div>
                <div className="min-w-0">
                  <div
                    id="hubCardTitle"
                    className="font-headline text-[13px] sm:text-[14px] font-bold text-on-surface"
                  >
                    {active.title}
                  </div>
                  <div
                    id="hubCardMeta"
                    className="text-[11px] sm:text-[12px] text-on-surface-variant"
                  >
                    {active.meta}
                  </div>
                </div>
              </div>
              <div
                className="flex items-center gap-2 shrink-0 w-full sm:w-auto"
                dir={lang === "ar" ? "rtl" : "ltr"}
              >
                <div className="flex-1 sm:flex-none rounded-xl bg-[#ECFDF5] border border-[#10B981]/30 px-3 py-1.5 text-center">
                  <div className="text-[10px] font-semibold text-[#047857]">{copy.homeLabel}</div>
                  <div id="hubCardHome" className="font-mono text-[13px] font-bold text-on-surface">
                    {active.home}
                  </div>
                </div>
                <div className="flex-1 sm:flex-none rounded-xl bg-[#F5F5F7] border border-black/[0.08] px-3 py-1.5 text-center">
                  <div className="text-[10px] font-semibold text-on-surface-variant">
                    {copy.deskLabel}
                  </div>
                  <div id="hubCardDesk" className="font-mono text-[13px] font-bold text-on-surface">
                    {active.desk}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
