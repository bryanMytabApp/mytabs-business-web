import React, { useState, useRef, useEffect } from "react";
import ReactDOM from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import { toast } from "react-toastify";
import moment from "moment";
import QRCode from "react-qr-code";
import { ComposedChart, Area, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceArea } from "recharts";
import { createEvent, updateEvent, deleteEvent, getPresignedUrlForEvent, getEventsByUserId } from "../../services/eventService";
import { getBusiness } from "../../services/businessService";
import { getCustomerSubscription, getSystemSubscriptions } from "../../services/paymentService";
import { getMyOrganizations, getOrganizationBusinesses } from "../../services/organizationService";
import { getWeatherPreview } from "../../services/weatherPreviewService";
import { setHelpRoute } from "../../components/TabsHelp/helpRoute";
import { computeTabsFee, ticketFeeLabel, resolveScheduleDate } from "../../utils/pricing/ticketFee";
import axios from "axios";
import http from "../../utils/axios/http";
const EventMembers = React.lazy(() => import("./EventMembers"));

// ─── STYLES ───────────────────────────────────────────────────────────────────
const G = `
@import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&display=swap');
:root{
--or:#F5A623;--ord:#E09415;--te:#5BB8C1;--ted:#3D9DA6;
--tx:var(--ktd-ink, #2d3748);--mu:var(--ktd-ink-mute, #8a9ab0);--li:#c4cdd6;
--ca:var(--ktd-panel, rgba(255,255,255,.90));--ib:var(--ktd-panel, rgba(255,255,255,.95));--ibr:color-mix(in srgb, #dde4ed var(--ktd-tint-line, 100%), var(--ktd-panel, #fff));
--sh:0 4px 28px rgba(0,0,0,.08);--ss:0 2px 12px rgba(0,0,0,.05);
--tr:.2s cubic-bezier(.4,0,.2,1);
}
.ecn-wrap{min-height:100vh;background:var(--ktd-bg, linear-gradient(135deg,#e8f4fd 0%,#dbeeff 35%,#f0f8ff 65%,#e2eeff 100%));padding:24px;font-family:'Nunito',sans-serif;color:var(--tx);overflow-x:hidden}
.ecn-header{max-width:1200px;margin:0 auto 20px;padding:0;width:100%}
.ecn-layout{display:flex;gap:28px;max-width:1200px;margin:0 auto;align-items:flex-start}
.ecn-sidebar{width:220px;flex-shrink:0;position:sticky;top:24px;display:flex;flex-direction:column;align-items:center;gap:16px}
.ecn-side-img-row{display:flex;flex-direction:column;align-items:center;gap:16px;width:100%}
.ecn-side-img{width:200px;height:200px;border-radius:16px;background:var(--ktd-panel, #FFFFFF);border:none;display:flex;align-items:center;justify-content:center;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,.06)}
.ecn-side-img img{width:100%;height:100%;object-fit:cover}
.ecn-side-img-empty{display:flex;flex-direction:column;align-items:center;gap:8px;color:var(--mu);font-size:12px;font-weight:600}
.ecn-side-qr{width:200px;background:var(--ktd-panel, #FFFFFF);border-radius:16px;padding:16px;display:flex;flex-direction:column;align-items:center;gap:10px;border:none;box-shadow:0 2px 12px rgba(0,0,0,.06)}
.ecn-side-qr-img{width:140px;height:140px;background:var(--ktd-bg, #f8f8f8);border-radius:8px;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden}
.ecn-side-qr-img svg{width:100%;height:100%}
.ecn-side-qr-placeholder{width:140px;height:140px;background:repeating-conic-gradient(#333 0% 25%,#fff 0% 50%) 50%/14px 14px;border-radius:8px;opacity:.15}
.ecn-side-code{font-size:10.5px;font-weight:700;color:var(--mu);letter-spacing:.5px;text-align:center;word-break:break-all}
.ecn-side-print{padding:7px 18px;border-radius:20px;background:transparent;border:2px solid #00AAD6;color:#00AAD6;font-size:12px;font-weight:600;font-family:'Outfit','Nunito',sans-serif;cursor:pointer;transition:all var(--tr)}
.ecn-side-print:hover{background:#00AAD6;color:#fff}
.ecn-side-name{font-size:13px;font-weight:800;color:var(--tx);text-align:center;max-width:180px;word-wrap:break-word}
.ecn-side-submit{padding:8px 24px;border-radius:20px;background:#F09925;border:2px solid transparent;color:#fff;font-size:12px;font-weight:600;font-family:'Outfit','Nunito',sans-serif;cursor:pointer;box-shadow:none;transition:all var(--tr)}
.ecn-side-submit:hover{background:var(--ktd-panel, #fff);color:#00AAD6;border-color:#00AAD6}
.ecn-page{flex:1;min-width:0;padding:0 0 80px;animation:ecnFadeUp .25s ease both;font-family:'Nunito',sans-serif;color:var(--tx)}
.ecn-page-w{max-width:none}
.ecn-steps{display:inline-flex;align-items:center;gap:4px;background:var(--ktd-panel, rgba(255,255,255,0.75));backdrop-filter:blur(18px) saturate(1.4);border:1.5px solid rgba(200,220,240,0.6);box-shadow:0 4px 20px rgba(0,100,180,0.06);border-radius:14px;padding:14px 18px;margin-bottom:24px;width:100%}
.ecn-step-btn{padding:8px 18px;border:none;border-radius:9px;font-size:13px;font-weight:500;color:var(--ktd-ink-soft, #5a738a);cursor:default;transition:all 0.22s;font-family:'Nunito',sans-serif;background:none;white-space:nowrap}
.ecn-bb-full{display:inline}.ecn-bb-short{display:none}
@media(max-width:540px){.ecn-bb-full{display:none}.ecn-bb-short{display:inline}}
.ecn-step-btn.cur{background:#0077cc;color:#fff;font-weight:700;box-shadow:0 2px 8px rgba(0,119,204,0.25)}
.ecn-step-btn.done{color:#1ab76b;font-weight:600}
.ecn-tkt-grid{display:grid;grid-template-columns:200px 1fr 280px;gap:16px;align-items:start}
.ecn-pg-h{font-size:22px;font-weight:700;color:#F09925;margin-bottom:5px;font-family:'Outfit','Nunito',sans-serif}
.ecn-pg-s{font-size:13px;color:var(--ktd-ink-soft, #6B7280);margin-bottom:24px;line-height:1.5}
.ecn-card{background:var(--ktd-panel, #FFFFFF);border-radius:16px;padding:24px;box-shadow:0 2px 12px rgba(0,0,0,.06);margin-bottom:16px}
.ecn-cs{font-size:13px;font-weight:700;color:var(--ktd-ink, #111827);letter-spacing:0;text-transform:none;margin-bottom:15px;display:flex;align-items:center;gap:7px}
.ecn-atg{display:flex;gap:12px;flex-wrap:wrap}
.ecn-atc{flex:1;min-width:120px;max-width:168px;background:var(--ktd-panel, #FFFFFF);border:1px solid var(--ktd-line, #E5E7EB);border-radius:12px;padding:20px 14px 16px;cursor:pointer;transition:all var(--tr);display:flex;flex-direction:column;align-items:center;gap:9px;position:relative}
.ecn-atc:hover:not(.ecn-atd){box-shadow:0 2px 8px rgba(0,0,0,.08);transform:translateY(-2px);background:var(--ktd-panel, #fff)}
.ecn-atc.ats{border-color:#00AAD6;background:color-mix(in srgb, #F0FDFF var(--ktd-tint, 100%), var(--ktd-panel, #fff));box-shadow:0 0 0 2px rgba(0,170,214,.12)}
.ecn-atc.atd{opacity:.40;cursor:not-allowed}
.ecn-atr{position:absolute;top:10px;right:12px;width:18px;height:18px;border-radius:50%;border:2px solid var(--ktd-line, #D1D5DB);display:flex;align-items:center;justify-content:center;transition:border-color var(--tr)}
.ecn-atc.ats .ecn-atr{border-color:#00AAD6}
.ecn-atd2{width:8px;height:8px;border-radius:50%;background:#00AAD6;display:none}
.ecn-atc.ats .ecn-atd2{display:block}
.ecn-at-l{font-size:13.5px;font-weight:800;color:var(--tx);text-align:center}
.ecn-atc.ats .ecn-at-l{color:var(--ted)}
.ecn-at-s{font-size:10.5px;color:var(--mu);text-align:center}
.ecn-fg{margin-bottom:16px}
.ecn-fg:last-child{margin-bottom:0}
.ecn-fl{display:block;font-size:13px;font-weight:600;color:var(--ktd-ink, #111827);margin-bottom:7px}
.ecn-fh{font-size:11.5px;color:var(--mu);margin-top:-3px;margin-bottom:7px}
.ecn-fi,.ecn-fs,.ecn-fta{width:100%;padding:10px 14px;background:var(--ktd-panel, #FFFFFF);border:1px solid var(--ktd-line, #E5E7EB);border-radius:8px;font-size:14px;font-weight:500;color:var(--tx);font-family:'Outfit','Nunito',sans-serif;transition:all var(--tr);outline:none;appearance:none;box-sizing:border-box}
.ecn-fi:focus,.ecn-fs:focus,.ecn-fta:focus{border-color:#4F46E5;box-shadow:0 0 0 3px rgba(79,70,229,.1);background:var(--ktd-panel, #fff)}
/* Date field */
.ecn-df{position:relative;width:100%}
.ecn-df-trigger{display:flex;align-items:center;gap:6px;padding:0 6px 0 14px;text-align:left}
.ecn-df-trigger:focus-within{border-color:#4F46E5;box-shadow:0 0 0 3px rgba(79,70,229,.1);background:var(--ktd-panel, #fff)}
.ecn-df-input{flex:1;min-width:0;border:none;outline:none;background:transparent;padding:10px 0;font-size:14px;font-weight:500;color:var(--tx);font-family:'Outfit','Nunito',sans-serif}
.ecn-df-input::placeholder{color:var(--mu);font-weight:500}
.ecn-df-calbtn{flex-shrink:0;width:32px;height:32px;display:flex;align-items:center;justify-content:center;border:none;background:none;border-radius:7px;cursor:pointer;transition:background var(--tr)}
.ecn-df-calbtn:hover{background:var(--ktd-bg, #F3F4F6)}
.ecn-df-pop{position:absolute;top:calc(100% + 8px);left:0;z-index:60;width:300px;max-width:calc(100vw - 32px);background:var(--ktd-panel, #fff);border:1px solid var(--ktd-line, #E5E7EB);border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.16);padding:14px;font-family:'Outfit','Nunito',sans-serif;animation:ecnFadeUp .14s ease both}
.ecn-df-nav{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}
.ecn-df-navb{width:32px;height:32px;border:1px solid var(--ktd-line, #E5E7EB);background:var(--ktd-panel, #fff);border-radius:8px;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:all var(--tr)}
.ecn-df-navb:hover{background:var(--ktd-bg, #F3F4F6);border-color:var(--ktd-line, #D1D5DB)}
.ecn-df-title{font-size:14.5px;font-weight:700;color:var(--ktd-ink, #111827)}
.ecn-df-dow{display:grid;grid-template-columns:repeat(7,1fr);margin-bottom:4px}
.ecn-df-dow span{text-align:center;font-size:11px;font-weight:700;color:var(--mu);padding:4px 0}
.ecn-df-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:2px}
.ecn-df-cell{aspect-ratio:1;min-height:36px;border:none;background:none;border-radius:9px;font-size:13.5px;font-weight:600;color:var(--tx);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background var(--tr),color var(--tr)}
.ecn-df-cell:hover:not(:disabled):not(.ecn-df-empty){background:color-mix(in srgb, #EEF2FF var(--ktd-tint, 100%), var(--ktd-panel, #fff))}
.ecn-df-empty{cursor:default}
.ecn-df-cell:disabled{color:#CBD5E1;cursor:not-allowed}
.ecn-df-today{box-shadow:inset 0 0 0 1.5px #C7D2FE}
.ecn-df-sel{background:#4F46E5;color:#fff}
.ecn-df-sel:hover{background:#4338CA}
.ecn-df-foot{display:flex;justify-content:space-between;align-items:center;margin-top:10px;padding-top:10px;border-top:1px solid var(--ktd-line, #F1F3F5)}
.ecn-df-todaybtn,.ecn-df-clear{background:none;border:none;font-size:12.5px;font-weight:700;cursor:pointer;padding:4px 6px;border-radius:6px;font-family:inherit}
.ecn-df-todaybtn{color:color-mix(in srgb, #4F46E5 var(--ktd-text-mix, 100%), #fff)}
.ecn-df-todaybtn:hover{background:color-mix(in srgb, #EEF2FF var(--ktd-tint, 100%), var(--ktd-panel, #fff))}
.ecn-df-clear{color:var(--mu)}
.ecn-df-clear:hover{color:#EF4444}
.ecn-fi::placeholder{color:var(--ktd-ink-mute, #9CA3AF)}
.ecn-fi.ferr,.ecn-fs.ferr,.ecn-fta.ferr{border-color:#ef4444;background:var(--ktd-bg, #fff5f5)}
.ecn-fi.ferr:focus,.ecn-fs.ferr:focus,.ecn-fta.ferr:focus{border-color:#ef4444;box-shadow:0 0 0 3px rgba(239,68,68,.12)}
.ecn-ferr{display:flex;align-items:center;gap:5px;font-size:11.5px;font-weight:700;color:color-mix(in srgb, #dc2626 var(--ktd-text-mix, 100%), #fff);margin-top:5px}
.ecn-fta{resize:none;min-height:60px;line-height:1.6}
.ecn-fr{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.ecn-fr3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px}
.ecn-sw{position:relative}
.ecn-sw::after{content:'';position:absolute;right:13px;top:50%;transform:translateY(-50%);border:5px solid transparent;border-top:6px solid #6B7280;margin-top:3px;pointer-events:none}
.ecn-rrow{display:flex;align-items:flex-start;gap:10px;padding:12px 14px;background:var(--ktd-panel, #FFFFFF);border:1px solid var(--ktd-line, #E5E7EB);border-radius:8px;cursor:pointer;transition:all var(--tr);margin-bottom:9px}
.ecn-rrow:last-child{margin-bottom:0}
.ecn-rrow:hover{background:var(--ktd-bg, #FAFBFC);border-color:var(--ktd-line, #D1D5DB)}
.ecn-rrow.rsel{border-color:#00AAD6;background:color-mix(in srgb, #F0FDFF var(--ktd-tint, 100%), var(--ktd-panel, #fff))}
.ecn-rci{width:19px;height:19px;border-radius:50%;border:2px solid var(--ktd-line, #D1D5DB);flex-shrink:0;margin-top:1px;display:flex;align-items:center;justify-content:center;transition:border-color var(--tr)}
.ecn-rrow.rsel .ecn-rci{border-color:#00AAD6}
.ecn-rin{width:9px;height:9px;border-radius:50%;background:#00AAD6;display:none}
.ecn-rrow.rsel .ecn-rin{display:block}
.ecn-rl2{font-size:13.5px;font-weight:700;color:var(--tx)}
.ecn-rs2{font-size:11.5px;color:var(--mu);margin-top:2px}

.ecn-upl{border:2px dashed var(--ktd-line, rgba(0,0,0,.13));border-radius:13px;background:var(--ktd-glass, rgba(255,255,255,.45));display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;padding:50px 22px;cursor:pointer;transition:all var(--tr);position:relative;text-align:center}
.ecn-upl:hover{border-color:var(--or);background:rgba(245,166,35,.04)}
.ecn-upl.hi{padding:16px;border-style:solid;border-color:var(--te);background:rgba(91,184,193,.05)}
.ecn-upl img{max-width:100%;max-height:170px;border-radius:9px;object-fit:contain}
.ecn-upl-del{position:absolute;top:9px;right:9px;width:25px;height:25px;border-radius:50%;background:#ef4444;color:#fff;border:none;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;cursor:pointer}
.ecn-upl-tx{font-size:13.5px;color:var(--mu)}
.ecn-upl-lk{color:var(--or);font-weight:700}
.ecn-upl-hi{font-size:11px;color:var(--li)}
.ecn-tc{display:flex;flex-direction:column;gap:9px}
.ecn-trow{display:flex;align-items:center;gap:9px;padding:11px 13px;background:var(--ktd-panel, #fff);border:1.5px solid var(--ibr);border-radius:11px;cursor:pointer;transition:all var(--tr)}
.ecn-trow:hover{border-color:rgba(91,184,193,.4)}
.ecn-trow.tsel{border-color:var(--te);box-shadow:0 0 0 2px rgba(91,184,193,.12)}
.ecn-trow.terr{border-color:#ef4444;background:var(--ktd-bg, #fff5f5)}
.ecn-trow.terr.tsel{box-shadow:0 0 0 2px rgba(239,68,68,.14)}
.ecn-trow.terr .ecn-tm{color:color-mix(in srgb, #dc2626 var(--ktd-text-mix, 100%), #fff);font-weight:700}
.ecn-terr-dot{flex:0 0 auto;width:16px;height:16px;border-radius:50%;background:#ef4444;color:#fff;font-size:11px;font-weight:900;line-height:16px;text-align:center}
.ecn-tn{font-size:13px;font-weight:700;color:var(--tx);flex:1}
.ecn-tm{font-size:11px;color:var(--mu)}
.ecn-tdel{width:24px;height:24px;border-radius:6px;background:rgba(239,68,68,.08);border:none;color:#ef4444;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:background var(--tr)}
.ecn-tdel:hover{background:rgba(239,68,68,.18)}
.ecn-tadd{display:flex;align-items:center;gap:7px;padding:12px 14px;background:var(--ktd-glass, rgba(255,255,255,.55));border:1.5px dashed var(--ktd-line, rgba(0,0,0,.11));border-radius:11px;cursor:pointer;font-size:13px;font-weight:700;color:var(--ted);font-family:'Nunito',sans-serif;transition:all var(--tr);border-width:1.5px}
.ecn-tadd:hover{background:rgba(91,184,193,.08);border-color:var(--te)}
.ecn-tform{background:var(--ktd-glass, rgba(255,255,255,.65));border-radius:13px;padding:18px;border:1.5px solid var(--ktd-line, rgba(0,0,0,.07))}
.ecn-fee{display:flex;justify-content:space-between;font-size:12.5px;color:var(--mu);padding:3px 0}
.ecn-fee.fb{font-size:13.5px;font-weight:800;color:var(--tx)}
.ecn-fee.fg2{color:#16a34a;font-weight:800;font-size:13.5px}
.ecn-fdv{height:1px;background:var(--ibr);margin:8px 0}
.ecn-pc{background:var(--ktd-panel, #fff);border-radius:13px;padding:17px 19px;border:1.5px solid var(--ktd-line, rgba(0,0,0,.06));box-shadow:var(--ss);margin-top:13px}
.ecn-pl{font-size:10px;font-weight:800;color:var(--mu);text-transform:uppercase;letter-spacing:.7px;margin-bottom:3px}
.ecn-pv{font-size:13px;font-weight:700;color:var(--tx);margin-bottom:8px}
.ecn-tbtn{width:100%;padding:12px;background:var(--te);color:#fff;border:none;border-radius:10px;font-size:13.5px;font-weight:800;font-family:'Nunito',sans-serif;cursor:pointer;margin-top:13px;transition:background var(--tr)}
.ecn-tbtn:hover{background:var(--ted)}
.ecn-kc{background:var(--ktd-glass, rgba(255,255,255,.62));border:1.5px solid var(--ibr);border-radius:13px;padding:19px 21px;margin-bottom:12px;position:relative;transition:box-shadow var(--tr)}
.ecn-kc:hover{box-shadow:var(--ss)}
.ecn-kn{display:inline-flex;align-items:center;justify-content:center;width:25px;height:25px;border-radius:7px;background:rgba(245,166,35,.11);color:var(--or);font-size:11px;font-weight:900}
.ecn-kd{position:absolute;top:12px;right:12px;width:25px;height:25px;border-radius:6px;background:rgba(239,68,68,.08);border:none;color:#ef4444;font-size:11.5px;font-weight:700;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:background var(--tr)}
.ecn-kd:hover{background:rgba(239,68,68,.18)}
.ecn-ri{flex:1;height:5px;border-radius:99px;appearance:none;cursor:pointer;outline:none;background:linear-gradient(to right,var(--or) 0%,var(--or) var(--p,70%),var(--ibr) var(--p,70%))}
.ecn-ri::-webkit-slider-thumb{appearance:none;width:18px;height:18px;border-radius:50%;background:var(--or);border:3px solid var(--ktd-panel, #fff);box-shadow:0 2px 5px rgba(0,0,0,.18);cursor:pointer}
.ecn-kadd{width:100%;padding:12px;background:var(--ktd-glass, rgba(255,255,255,.65));border:2px dashed var(--ktd-line, rgba(0,0,0,.11));border-radius:12px;font-size:13.5px;font-weight:700;color:var(--ted);font-family:'Nunito',sans-serif;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:7px;transition:all var(--tr)}
.ecn-kadd:hover{background:rgba(91,184,193,.08);border-color:var(--te)}
.ecn-pp{padding:7px 14px;border-radius:99px;background:var(--ktd-panel, rgba(255,255,255,.72));border:1.5px solid var(--ibr);font-size:12px;font-weight:700;color:var(--ted);font-family:'Nunito',sans-serif;cursor:pointer;transition:all var(--tr)}
.ecn-pp:hover{background:var(--ktd-panel, #fff);border-color:var(--te);transform:translateY(-1px)}

.ecn-chr{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;background:var(--ktd-glass, rgba(255,255,255,.62));border:1.5px solid var(--ibr);border-radius:11px;margin-bottom:8px;transition:border-color var(--tr)}
.ecn-chr.on{border-color:rgba(91,184,193,.38);background:rgba(91,184,193,.04)}
.ecn-chl{display:flex;align-items:center;gap:11px}
.ecn-chn{font-size:13.5px;font-weight:700;color:var(--tx)}
.ecn-chd{font-size:11.5px;color:var(--mu);margin-top:2px}
.ecn-tog{width:42px;height:23px;border-radius:99px;border:none;position:relative;cursor:pointer;padding:0;flex-shrink:0;transition:background var(--tr)}
.ecn-tog.on{background:var(--te)}
.ecn-tog.off{background:var(--ibr)}
.ecn-tok{position:absolute;top:2.5px;width:18px;height:18px;border-radius:50%;background:var(--ktd-panel, #fff);box-shadow:0 1px 4px rgba(0,0,0,.16);transition:left var(--tr)}
.ecn-tog.on .ecn-tok{left:21px}
.ecn-tog.off .ecn-tok{left:2.5px}
.ecn-cpg{display:flex;flex-wrap:wrap;gap:8px}
.ecn-cpb{padding:7px 15px;border-radius:99px;font-size:12.5px;font-weight:700;font-family:'Nunito',sans-serif;cursor:pointer;transition:all var(--tr);border:1.5px solid}
.ecn-cpb.on{background:rgba(245,166,35,.11);color:var(--or);border-color:var(--or)}
.ecn-cpb.off{background:var(--ktd-glass, rgba(255,255,255,.65));color:var(--mu);border-color:var(--ibr)}
.ecn-cpb:hover{transform:translateY(-1px)}
.ecn-st{display:flex;gap:4px;background:rgba(0,0,0,.055);padding:4px;border-radius:11px;margin-bottom:18px;width:fit-content}
.ecn-stb{padding:7px 20px;border:none;border-radius:8px;font-family:'Nunito',sans-serif;font-size:12.5px;font-weight:700;cursor:pointer;transition:all .18s}
.ecn-stb.on{background:var(--ktd-panel, #fff);color:var(--or);box-shadow:0 2px 8px rgba(0,0,0,.08)}
.ecn-stb.off{background:transparent;color:var(--mu)}
.ecn-rv-s{background:var(--ktd-glass, rgba(255,255,255,.65));border-radius:13px;padding:17px 19px;margin-bottom:11px;border:1.5px solid var(--ktd-line, rgba(0,0,0,.055))}
.ecn-rv-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:11px}
.ecn-rv-t{font-size:13px;font-weight:800;color:var(--tx);display:flex;align-items:center;gap:7px}
.ecn-rv-e{font-size:12px;color:var(--ted);font-weight:700;cursor:pointer;border:none;background:none;font-family:'Nunito',sans-serif}
.ecn-rv-r{display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--ktd-line, rgba(0,0,0,.04));font-size:13px}
.ecn-rv-r:last-child{border-bottom:none}
.ecn-rv-l{color:var(--mu);font-weight:600}
.ecn-rv-v{color:var(--tx);font-weight:700;text-align:right;max-width:64%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ecn-kpill{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:99px;background:rgba(245,166,35,.10);color:var(--or);font-size:11.5px;font-weight:700;margin:3px}
.ecn-ok-box{background:rgba(91,184,193,.08);border:1.5px solid rgba(91,184,193,.22);border-radius:13px;padding:13px 17px;margin-bottom:20px}
.ecn-err{border-color:#ef4444 !important;box-shadow:0 0 0 2px rgba(239,68,68,.12) !important}
.ecn-err-msg{font-size:11.5px;color:#ef4444;font-weight:600;margin-top:4px}
.ecn-err-banner{background:rgba(239,68,68,.06);border:1.5px solid rgba(239,68,68,.2);border-radius:10px;padding:10px 14px;margin-bottom:16px;display:flex;align-items:center;gap:8px;font-size:12.5px;color:#ef4444;font-weight:600}
.ecn-bn{background:var(--or);color:#fff;border:none;border-radius:12px;padding:12px 34px;font-size:14.5px;font-weight:800;font-family:'Nunito',sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:8px;box-shadow:0 4px 16px rgba(245,166,35,.33);transition:all var(--tr)}
.ecn-bn:hover{background:var(--ord);transform:translateY(-1px);box-shadow:0 6px 20px rgba(245,166,35,.40)}
.ecn-bn:disabled{opacity:.45;cursor:not-allowed;transform:none}
.ecn-bb{background:var(--ktd-panel, rgba(255,255,255,.80));color:var(--tx);border:1.5px solid var(--ktd-line, rgba(0,0,0,.09));border-radius:10px;padding:8px 17px;font-size:13px;font-weight:700;font-family:'Nunito',sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:6px;transition:all var(--tr)}
.ecn-bb:hover{background:var(--ktd-panel, #fff)}
.ecn-bsk{background:transparent;color:var(--mu);border:1.5px solid var(--ibr);border-radius:10px;padding:8px 17px;font-size:13px;font-weight:700;font-family:'Nunito',sans-serif;cursor:pointer;transition:all var(--tr)}
.ecn-bsk:hover{background:var(--ktd-panel, rgba(255,255,255,.7));color:var(--tx)}
.ecn-bla{background:linear-gradient(130deg,var(--or) 0%,#f97316 100%);color:#fff;border:none;border-radius:12px;padding:14px 46px;font-size:15.5px;font-weight:900;font-family:'Nunito',sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:10px;box-shadow:0 6px 22px rgba(245,166,35,.38);transition:all var(--tr)}
.ecn-bla:hover{transform:translateY(-2px);box-shadow:0 8px 28px rgba(245,166,35,.46)}
.ecn-foot{position:sticky;bottom:0;background:var(--ktd-panel, rgba(255,255,255,.92));backdrop-filter:blur(16px);border-top:1px solid var(--ktd-line, #E5E7EB);padding:13px 24px;display:flex;justify-content:space-between;align-items:center;box-shadow:0 -2px 12px rgba(0,0,0,.04);border-radius:0 0 16px 16px;margin-top:20px}
.ecn-fr2{display:flex;gap:9px;align-items:center}
.ecn-bdg{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:99px;font-size:11px;font-weight:700}
.ecn-bt2{background:rgba(91,184,193,.13);color:var(--ted)}
.ecn-bo2{background:rgba(245,166,35,.12);color:var(--or)}
.ecn-ek{text-align:center;padding:28px 18px;border:2px dashed var(--ktd-line, rgba(0,0,0,.10));border-radius:13px;background:var(--ktd-glass, rgba(255,255,255,.38))}
.ecn-succ{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:60vh;text-align:center;padding:36px;max-width:600px;margin:0 auto}
.ecn-si{font-size:64px;margin-bottom:16px;animation:ecnPop .5s cubic-bezier(.175,.885,.32,1.275) .15s both}
.ecn-sh{font-size:24px;font-weight:900;color:var(--tx);margin-bottom:9px}
.ecn-ss2{font-size:13.5px;color:var(--mu);max-width:380px;margin-bottom:28px;line-height:1.7}
.ecn-sdcard{background:var(--ktd-panel, #fff);border:1.5px solid var(--ibr);border-radius:14px;margin-bottom:12px;overflow:hidden;transition:box-shadow var(--tr)}
.ecn-sdcard:hover{box-shadow:var(--ss)}
.ecn-sdhd{display:flex;align-items:center;gap:11px;padding:14px 16px;cursor:pointer;user-select:none}
.ecn-sdhd:hover{background:rgba(0,0,0,.02)}
.ecn-sdnum{width:28px;height:28px;border-radius:8px;background:rgba(91,184,193,.12);color:var(--ted);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;flex-shrink:0}
.ecn-sdtitle{font-size:13.5px;font-weight:700;color:var(--tx)}
.ecn-sdsub{font-size:11.5px;color:var(--mu);margin-top:2px}
.ecn-sdbd{padding:0 16px 16px;border-top:1px solid var(--ibr)}
.ecn-sdc{transition:transform var(--tr);color:var(--mu);flex-shrink:0}
.ecn-sdc.op{transform:rotate(180deg)}
.ecn-sdadd{width:100%;padding:13px;background:var(--ktd-glass, rgba(255,255,255,.65));border:2px dashed var(--ktd-line, rgba(0,0,0,.11));border-radius:13px;font-size:13.5px;font-weight:700;color:var(--ted);font-family:'Nunito',sans-serif;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:7px;transition:all var(--tr);margin-top:4px}
.ecn-sdadd:hover{background:rgba(91,184,193,.08);border-color:var(--te)}
.ecn-sddel{width:26px;height:26px;border-radius:7px;background:rgba(239,68,68,.08);border:none;color:#ef4444;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:background var(--tr)}
.ecn-sddel:hover{background:rgba(239,68,68,.18)}
.ecn-schip{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:99px;font-size:11px;font-weight:700}
.ecn-sch-sc{background:rgba(91,184,193,.13);color:var(--ted)}
.ecn-sch-so{background:rgba(245,166,35,.12);color:var(--or)}
.ecn-sch-dn{background:rgba(0,0,0,.07);color:var(--mu)}
.ecn-sbar{display:flex;gap:20px;flex-wrap:wrap;padding:13px 17px;background:rgba(91,184,193,.07);border-radius:12px;margin-bottom:15px;border:1.5px solid rgba(91,184,193,.18)}
.ecn-sbi{text-align:center}
.ecn-sbv{font-size:20px;font-weight:900;color:var(--ted);line-height:1}
.ecn-sbl{font-size:10.5px;color:var(--mu);font-weight:700;margin-top:3px}
.ecn-vis{display:flex;gap:12px;flex-wrap:wrap}
.ecn-visc{flex:1;min-width:140px;background:var(--ktd-panel, #FFFFFF);border:1px solid var(--ktd-line, #E5E7EB);border-radius:8px;padding:14px 16px;cursor:pointer;transition:all var(--tr);display:flex;align-items:flex-start;gap:10px}
.ecn-visc:hover{background:var(--ktd-bg, #FAFBFC);border-color:var(--ktd-line, #D1D5DB)}
.ecn-visc.vsel{border-color:#00AAD6;background:color-mix(in srgb, #F0FDFF var(--ktd-tint, 100%), var(--ktd-panel, #fff));box-shadow:0 0 0 2px rgba(0,170,214,.12)}
.ecn-vrad{width:18px;height:18px;border-radius:50%;border:2px solid var(--ktd-line, #D1D5DB);flex-shrink:0;margin-top:1px;display:flex;align-items:center;justify-content:center;transition:border-color var(--tr)}
.ecn-visc.vsel .ecn-vrad{border-color:#00AAD6}
.ecn-vdot{width:8px;height:8px;border-radius:50%;background:#00AAD6;display:none;margin:0}
.ecn-visc.vsel .ecn-vdot{display:block}
.ecn-vl{font-size:13.5px;font-weight:700;color:var(--tx)}
.ecn-vd{font-size:11.5px;color:var(--mu);margin-top:2px}
@keyframes ecnFadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
@keyframes ecnPop{from{transform:scale(.4);opacity:0}to{transform:scale(1);opacity:1}}
@media(max-width:860px){.ecn-page{padding:18px 14px 100px}.ecn-fr,.ecn-fr3{grid-template-columns:1fr}.ecn-foot{padding:12px 16px}.ecn-layout{flex-direction:column}.ecn-sidebar{width:100%;position:static;flex-direction:row;flex-wrap:nowrap;justify-content:stretch;align-items:stretch;gap:12px}.ecn-side-img-row,.ecn-side-qr{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding:12px;background:var(--ktd-panel, #fff);border-radius:16px;box-shadow:0 2px 12px rgba(0,0,0,.06);gap:10px}.ecn-side-img{width:100%;height:auto;aspect-ratio:1/1;flex-shrink:0;box-shadow:none;border-radius:12px}.ecn-side-img img{width:100%;height:100%;object-fit:cover}.ecn-side-img-row .ecn-side-print,.ecn-side-qr .ecn-side-print{margin:0;white-space:nowrap;align-self:stretch;text-align:center}.ecn-side-qr-img{width:100%;max-width:160px;height:auto;aspect-ratio:1/1;flex-shrink:0}.ecn-side-code{text-align:center;font-size:11px;word-break:break-all}.ecn-steps{flex-wrap:nowrap;gap:6px;overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch;scroll-snap-type:x proximity;scrollbar-width:none;padding:10px 12px;justify-content:flex-start}.ecn-steps::-webkit-scrollbar{display:none}.ecn-step-btn{flex:0 0 auto;scroll-snap-align:center;padding:8px 14px}.ecn-vis{flex-direction:column}.ecn-tkt-grid{grid-template-columns:1fr;gap:16px}.ecn-header .ecn-steps{flex-direction:row;align-items:center}.ecn-wrap{padding:12px}.ecn-rv-r{flex-direction:column;gap:2px}.ecn-rv-v{max-width:100%;text-align:left;word-break:break-word}.ecn-card{padding:16px}.ecn-rv-s{padding:14px}.ecn-header{padding:0}.ecn-pg-h{font-size:18px}.ecn-fi,.ecn-fs,.ecn-fta{font-size:16px;padding:14px}.ecn-fl{font-size:14px;margin-bottom:10px}}.ecn-side-qr-placeholder{width:80px;height:80px}}
.ecn-del-btn{background:#ef4444;color:#fff;border:none;border-radius:10px;padding:8px 17px;font-size:13px;font-weight:700;font-family:'Nunito',sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:6px;transition:all var(--tr)}
.ecn-del-btn:hover{background:#dc2626}
.ecn-del-btn:disabled{opacity:.5;cursor:not-allowed}
.ecn-del-foot{background:transparent;color:#ef4444;border:1.5px solid color-mix(in srgb, #fecaca var(--ktd-tint-line, 100%), var(--ktd-panel, #fff));border-radius:10px;padding:10px 18px;font-size:13px;font-weight:700;font-family:'Nunito',sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:6px;transition:all var(--tr)}
.ecn-del-foot:hover{background:color-mix(in srgb, #fef2f2 var(--ktd-tint, 100%), var(--ktd-panel, #fff));border-color:#ef4444}
.ecn-modal-overlay{position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;z-index:9999;animation:ecnFadeIn .2s ease}
.ecn-modal{background:var(--ktd-panel, #fff);border-radius:16px;padding:28px;max-width:420px;width:90%;box-shadow:0 20px 60px rgba(0,0,0,.2);animation:ecnSlideUp .25s ease}
.ecn-modal-icon{width:56px;height:56px;border-radius:50%;background:rgba(239,68,68,.1);display:flex;align-items:center;justify-content:center;margin:0 auto 16px}
.ecn-modal-title{font-size:20px;font-weight:800;color:var(--ktd-ink, #111827);text-align:center;margin-bottom:8px}
.ecn-modal-msg{font-size:14px;color:var(--ktd-ink-soft, #6B7280);text-align:center;margin-bottom:24px;line-height:1.6}
.ecn-modal-btns{display:flex;gap:12px;justify-content:center}
.ecn-modal-cancel{background:var(--ktd-bg, #f3f4f6);color:var(--ktd-ink, #374151);border:none;border-radius:10px;padding:12px 24px;font-size:14px;font-weight:700;font-family:'Nunito',sans-serif;cursor:pointer;transition:all var(--tr)}
.ecn-modal-cancel:hover{background:var(--ktd-raised, #e5e7eb)}
.ecn-modal-confirm{background:#ef4444;color:#fff;border:none;border-radius:10px;padding:12px 24px;font-size:14px;font-weight:700;font-family:'Nunito',sans-serif;cursor:pointer;transition:all var(--tr)}
.ecn-modal-confirm:hover{background:#dc2626}
.ecn-modal-confirm:disabled{opacity:.5;cursor:not-allowed}
@keyframes ecnFadeIn{from{opacity:0}to{opacity:1}}
@keyframes ecnSlideUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
@keyframes ecn-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
`;

// ─── ICONS ────────────────────────────────────────────────────────────────────
function I({ n, s = 20, c = "currentColor", w = 1.65 }) {
  const p = {
    home: <><path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z"/><path d="M9 21V12h6v9"/></>,
    cal: <><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></>,
    tag: <><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></>,
    film: <><rect x="2" y="2" width="20" height="20" rx="2"/><path d="M7 2v20M17 2v20M2 12h20M2 7h5M2 17h5M17 7h5M17 17h5"/></>,
    plus: <><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></>,
    up: <><polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.39 18.39A5 5 0 0018 9h-1.26A8 8 0 103 16.3"/></>,
    tkt: <><path d="M2 9a1 1 0 011-1h.5a1.5 1.5 0 000-3H3a1 1 0 01-1-1V3a1 1 0 011-1h18a1 1 0 011 1v1a1 1 0 01-1 1h-.5a1.5 1.5 0 000 3H21a1 1 0 011 1v6a1 1 0 01-1 1h-.5a1.5 1.5 0 000 3H21a1 1 0 011 1v1a1 1 0 01-1 1H3a1 1 0 01-1-1v-1a1 1 0 011-1h.5a1.5 1.5 0 000-3H3a1 1 0 01-1-1V9z"/></>,
    bell: <><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></>,
    chk: <><polyline points="20 6 9 17 4 12"/></>,
    info: <><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></>,
    pin: <><polygon points="3 11 22 2 13 21 11 13 3 11"/></>,
    clk: <><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></>,
    img: <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></>,
    link: <><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></>,
    ban: <><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></>,
    chev: <><polyline points="6 9 12 15 18 9"/></>,
    chevL: <><polyline points="15 18 9 12 15 6"/></>,
    bar: <><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></>,
    trash: <><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></>,
    warn: <><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></>,
    users: <><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></>,
  };
  return <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">{p[n]}</svg>;
}

// ─── DATE FIELD ───────────────────────────────────────────────────────────────
// Friendly date picker. Value in/out is a "YYYY-MM-DD" string (same as native
// <input type="date">), so all downstream moment()/formatting keeps working.
// Solves: cramped native popup + accidental year edits (e.g. "0020").
const DF_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DF_DOW = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const dfPad = n => String(n).padStart(2, "0");
const dfToStr = d => `${d.getFullYear()}-${dfPad(d.getMonth() + 1)}-${dfPad(d.getDate())}`;
const dfParse = s => {
  if (!s || typeof s !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isNaN(d.getTime()) ? null : d;
};
// Masked display (MM/DD/YYYY) used inside the editable text input.
const dfInputLabel = s => {
  const d = dfParse(s);
  if (!d) return "";
  return `${dfPad(d.getMonth() + 1)}/${dfPad(d.getDate())}/${d.getFullYear()}`;
};
// Build a "YYYY-MM-DD" string from y / 0-indexed-month / d, validating that the
// calendar date round-trips (rejects Feb 30, month 13, etc.). Returns "" if invalid.
const dfBuild = (y, m, d) => {
  const dt = new Date(y, m, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m || dt.getDate() !== d) return "";
  if (y < 1000 || y > 9999) return "";
  return dfToStr(dt);
};
// Apply an MM/DD/YYYY mask to raw user input: keep digits only (max 8),
// then insert "/" separators. Returns the masked display string.
const dfApplyMask = raw => {
  const digits = (raw || "").replace(/\D/g, "").slice(0, 8);
  const mm = digits.slice(0, 2);
  const dd = digits.slice(2, 4);
  const yy = digits.slice(4, 8);
  let out = mm;
  if (dd) out += "/" + dd;
  if (yy) out += "/" + yy;
  return out;
};
// Convert a complete masked "MM/DD/YYYY" string to "YYYY-MM-DD" (or "" if incomplete/invalid).
const dfMaskToValue = masked => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(masked || "");
  if (!m) return "";
  return dfBuild(Number(m[3]), Number(m[1]) - 1, Number(m[2]));
};

function DateField({ value, onChange, hasError, minToday = true, id }) {
  const [open, setOpen] = React.useState(false);
  const [text, setText] = React.useState(dfInputLabel(value));
  const selected = dfParse(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const initView = selected || today;
  const [viewY, setViewY] = React.useState(initView.getFullYear());
  const [viewM, setViewM] = React.useState(initView.getMonth());
  const wrapRef = React.useRef(null);

  // Reflect external value changes back into the text field (edit mode, calendar picks, clears).
  React.useEffect(() => {
    setText(dfInputLabel(value));
  }, [value]);

  // Keep the calendar view aligned with an externally changed value when reopening.
  React.useEffect(() => {
    if (open) {
      const v = dfParse(value) || today;
      setViewY(v.getFullYear());
      setViewM(v.getMonth());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Close on outside click / Escape.
  React.useEffect(() => {
    if (!open) return;
    const onDoc = e => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    const onKey = e => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);

  // Handle each keystroke through the MM/DD/YYYY mask, and commit as soon as a
  // full, valid date has been entered.
  const handleMaskChange = e => {
    const masked = dfApplyMask(e.target.value);
    setText(masked);
    if (masked === "") {
      if (value) onChange("");
      return;
    }
    if (masked.length === 10) {
      const parsed = dfMaskToValue(masked);
      if (parsed && parsed !== value) onChange(parsed);
    }
  };

  // On blur: keep a valid completed date, otherwise revert to the last good value.
  const commitText = () => {
    const parsed = dfMaskToValue(text);
    if (parsed) {
      if (parsed !== value) onChange(parsed);
    } else if (text === "") {
      if (value) onChange("");
    } else {
      setText(dfInputLabel(value)); // revert incomplete/invalid input
    }
  };

  const stepMonth = delta => {
    let m = viewM + delta, y = viewY;
    if (m < 0) { m = 11; y -= 1; } else if (m > 11) { m = 0; y += 1; }
    setViewM(m); setViewY(y);
  };

  const firstDow = new Date(viewY, viewM, 1).getDay();
  const daysInMonth = new Date(viewY, viewM + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const isSameDay = (d, a) => a && a.getFullYear() === viewY && a.getMonth() === viewM && a.getDate() === d;
  const pick = d => {
    const chosen = new Date(viewY, viewM, d);
    onChange(dfToStr(chosen));
    setOpen(false);
  };

  return (
    <div className="ecn-df" ref={wrapRef}>
      <div className={`ecn-df-trigger ecn-fi${hasError ? " ecn-err" : ""}`}>
        <input
          type="text"
          id={id}
          className="ecn-df-input"
          placeholder="MM/DD/YYYY"
          value={text}
          onChange={handleMaskChange}
          onFocus={() => setOpen(true)}
          onBlur={commitText}
          onKeyDown={e => {
            if (e.key === "Enter") { e.preventDefault(); commitText(); setOpen(false); }
            else if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); }
          }}
          aria-label="Event date"
          autoComplete="off"
          inputMode="numeric"
          maxLength={10}
        />
        <button
          type="button"
          className="ecn-df-calbtn"
          aria-label="Open calendar"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(o => !o)}
        >
          <I n="cal" s={16} c="var(--mu)" w={1.8} />
        </button>
      </div>
      {open && (
        <div className="ecn-df-pop" role="dialog" aria-label="Choose date">
          <div className="ecn-df-nav">
            <button type="button" className="ecn-df-navb" aria-label="Previous month" onClick={() => stepMonth(-1)}><I n="chevL" s={16} c="var(--tx)" w={2} /></button>
            <div className="ecn-df-title">{DF_MONTHS[viewM]} {viewY}</div>
            <button type="button" className="ecn-df-navb" aria-label="Next month" onClick={() => stepMonth(1)}><I n="chev" s={16} c="var(--tx)" w={2} /></button>
          </div>
          <div className="ecn-df-dow">{DF_DOW.map(d => <span key={d}>{d}</span>)}</div>
          <div className="ecn-df-grid">
            {cells.map((d, i) => {
              if (d === null) return <span key={`e${i}`} className="ecn-df-cell ecn-df-empty" />;
              const cellDate = new Date(viewY, viewM, d);
              const disabled = minToday && cellDate < today;
              const sel = isSameDay(d, selected);
              const isToday = isSameDay(d, today);
              return (
                <button
                  key={d}
                  type="button"
                  disabled={disabled}
                  aria-pressed={sel}
                  className={`ecn-df-cell${sel ? " ecn-df-sel" : ""}${isToday && !sel ? " ecn-df-today" : ""}`}
                  onClick={() => pick(d)}
                >{d}</button>
              );
            })}
          </div>
          <div className="ecn-df-foot">
            <button type="button" className="ecn-df-todaybtn" onClick={() => { const t = new Date(); onChange(dfToStr(t)); setOpen(false); }}>Today</button>
            {value && <button type="button" className="ecn-df-clear" onClick={() => { onChange(""); setOpen(false); }}>Clear</button>}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── DATA ─────────────────────────────────────────────────────────────────────
const uid = () => Math.random().toString(36).slice(2, 8);
const CATS = ["Athletics", "Student Life", "Academic", "Alumni", "Community", "Arts & Culture", "Greek Life", "Career", "Conference", "Other"];
const TKTS = ["General Admission", "Free", "VIP", "Early Bird", "Student", "Senior", "Group", "Custom"];
const KT = [{ v: "number", l: "Count" }, { v: "currency", l: "Currency ($)" }, { v: "percentage", l: "Percentage (%)" }];
const CHS = [
  { id: "dash", n: "Dashboard Alerts", d: "Real-time in-app", ic: "bell", on: true },
  { id: "eml", n: "Email", d: "Coordinator & team", ic: "info", on: true },
  { id: "sms", n: "SMS / Text", d: "Critical alerts only", ic: "pin", on: true },
  { id: "push", n: "Push Notifications", d: "Mobile app", ic: "bell", on: true },
  { id: "slk", n: "Slack", d: "Team channel", ic: "link", on: false },
];
const SE = [{ n: 1, l: "Setup" }, { n: 2, l: "Media" }, { n: 3, l: "Ticketing" }, { n: 4, l: "Weather" }, { n: 5, l: "KPIs & Alerts" }, { n: 6, l: "Review" }];
const SS = [{ n: 1, l: "Setup" }, { n: 2, l: "Show Dates" }, { n: 3, l: "Media" }, { n: 4, l: "Ticketing" }, { n: 5, l: "Weather" }, { n: 6, l: "KPIs & Alerts" }, { n: 7, l: "Review" }];

// ─── SIDE PANEL ───────────────────────────────────────────────────────────────
function SidePanel({ f, onImageUpload, businessCode }) {
  const fileRef = useRef();
  const [showLightbox, setShowLightbox] = useState(false);
  const hasImage = !!f.media;
  // Only a real, backend-registered eventCode produces a scannable QR. A code
  // derived from the event name is NOT registered with the resolution service,
  // so its QR resolves to "Event not found". Never fabricate one here — gate the
  // QR/PDF on a real code and prompt the user to save when it's missing.
  const eventCode = (typeof f.eventCode === 'string' && f.eventCode.trim()) ? f.eventCode.trim() : null;
  const hasRealCode = !!eventCode;
  const qrValue = hasRealCode ? `https://keeptabs.app/e/${eventCode}` : null;

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (file && onImageUpload) onImageUpload(file);
  };

  const handlePrintQR = async () => {
    if (!hasRealCode) {
      toast.info("Save the event to generate its QR code first.");
      return;
    }
    try {
      const { jsPDF } = await import("jspdf");
      const svg = document.getElementById("ecn-qr-code");
      if (!svg) { toast.error("QR code not ready"); return; }

      const svgData = new XMLSerializer().serializeToString(svg);
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 1024;
      const ctx = canvas.getContext("2d");

      const img = new Image();
      const qrDataUrl = await new Promise((resolve, reject) => {
        img.onload = () => {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, 1024, 1024);
          ctx.drawImage(img, 0, 0, 1024, 1024);
          resolve(canvas.toDataURL("image/png"));
        };
        img.onerror = reject;
        img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgData)))}`;
      });

      const pdf = new jsPDF({ orientation: 'portrait', unit: 'in', format: [4, 6] });
      const eventName = f.name || 'Event';

      pdf.setFontSize(18);
      pdf.setFont('helvetica', 'bold');
      const nameWidth = pdf.getTextWidth(eventName);
      pdf.text(eventName, (4 - nameWidth) / 2, 0.7);

      const qrSize = 2.5;
      const qrX = (4 - qrSize) / 2;
      const qrY = 1.2;
      pdf.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

      pdf.setFontSize(12);
      pdf.setFont('helvetica', 'normal');
      const codeWidth = pdf.getTextWidth(eventCode);
      pdf.text(eventCode, (4 - codeWidth) / 2, qrY + qrSize + 0.4);

      pdf.setFontSize(8);
      pdf.setTextColor(100, 100, 100);
      const urlWidth = pdf.getTextWidth(qrValue);
      pdf.text(qrValue, (4 - urlWidth) / 2, 5.5);

      pdf.save(`${eventName.replace(/[^a-zA-Z0-9]/g, '_')}-QR.pdf`);
    } catch (err) {
      console.error('Failed to generate QR PDF:', err);
      toast.error('Failed to generate QR PDF');
    }
  };

  return (
    <div className="ecn-sidebar">
      {/* Event Image Card — image + Submit button. Wrapped so on mobile
          they line up side-by-side like the QR card below. */}
      <div className="ecn-side-img-row">
        <div className="ecn-side-img" style={hasImage ? { cursor: 'pointer' } : {}} onClick={() => hasImage && setShowLightbox(true)}>
          {hasImage
            ? <img src={f.media} alt="Event" />
            : <div className="ecn-side-img-empty"><I n="img" s={36} c="var(--li)" w={1.2} /><span>Event Image</span></div>
          }
        </div>
        <button className="ecn-side-print" onClick={() => fileRef.current?.click()}>
          Submit &uarr;
        </button>
      </div>
      <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleFile} />

      {/* Image Lightbox */}
      {showLightbox && hasImage && ReactDOM.createPortal(
        <div
          onClick={() => setShowLightbox(false)}
          style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center',
            justifyContent: 'center', zIndex: 99999, cursor: 'pointer',
            animation: 'ecnFadeIn .2s ease',
          }}
        >
          <img
            src={f.media}
            alt="Event preview"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '90vw', maxHeight: '85vh', borderRadius: 12,
              boxShadow: '0 20px 60px rgba(0,0,0,0.4)', cursor: 'default',
              objectFit: 'contain',
            }}
          />
          <button
            onClick={() => setShowLightbox(false)}
            style={{
              position: 'absolute', top: 20, right: 20, width: 36, height: 36,
              borderRadius: '50%', background: 'rgba(255,255,255,0.15)', border: 'none',
              color: '#fff', fontSize: 20, fontWeight: 700, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              backdropFilter: 'blur(4px)',
            }}
          >
            ✕
          </button>
        </div>,
        document.body
      )}

      {/* QR Code Card */}
      <div className="ecn-side-qr">
        {hasRealCode ? (
          <>
            <div className="ecn-side-qr-img">
              <QRCode
                id="ecn-qr-code"
                size={140}
                style={{ height: "auto", maxWidth: "100%", width: "140px" }}
                value={qrValue}
                viewBox="0 0 256 256"
                level="H"
              />
              {/* Tabs logo overlay */}
              <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: 36, height: 36, backgroundColor: "var(--ktd-panel, #fff)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", padding: "4px", boxShadow: "0 1px 4px rgba(0,0,0,.15)" }}>
                <img src="/tabs-logo.svg" alt="Tabs" style={{ width: 28, height: 28 }} onError={e => { e.target.style.display = "none"; e.target.parentElement.innerHTML = '<span style="font-size:14px;font-weight:900;color:#f97316">T</span>'; }} />
              </div>
            </div>
            <div className="ecn-side-code">{eventCode}</div>
            <button className="ecn-side-print" onClick={handlePrintQR}>Print QR Code (PDF)</button>
          </>
        ) : (
          /* No registered code yet — do NOT show a fabricated (non-resolving)
             QR. Prompt the user to save so a real code gets generated. */
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "16px 8px", textAlign: "center" }}>
            <div style={{ width: 140, height: 140, display: "flex", alignItems: "center", justifyContent: "center", border: "2px dashed var(--ibr)", borderRadius: 12, color: "var(--mu)" }}>
              <I n="tag" s={40} c="var(--li)" w={1.2} />
            </div>
            <div style={{ fontSize: 12, color: "var(--mu)", lineHeight: 1.4 }}>
              Save the event to generate its QR code.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── STEP 1: SETUP ────────────────────────────────────────────────────────────
function P1({ f, u, next, steps, editMode, eventId, onDelete, previewEventCode, allBusinesses, selectedBusinessId, onBusinessChange }) {
  const isS = f.adType === "shows";
  const [errors, setErrors] = useState({});
  const [attempted, setAttempted] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const addressInputRef = useRef(null);
  const autocompleteRef = useRef(null);

  const handleCopyCode = (code) => {
    navigator.clipboard.writeText(code);
    setCodeCopied(true);
    setTimeout(() => setCodeCopied(false), 2000);
  };

  const validate = () => {
    const errs = {};
    if (!f.adType) errs.adType = "Select an ad type";
    if (!f.name) errs.name = "Event name is required";
    if (!isS) {
      if (!f.date) errs.date = "Event date is required";
      if (!f.t1) errs.t1 = "Start time is required";
      if (!f.t2) errs.t2 = "End time is required";
    }
    return errs;
  };

  const handleNext = () => {
    setAttempted(true);
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length === 0) {
      next();
    } else {
      toast.error("Please fill in all required fields");
    }
  };

  // Clear individual errors as user types
  const handleChange = (key, val) => {
    u(key, val);
    if (attempted && errors[key]) {
      setErrors(prev => { const n = { ...prev }; delete n[key]; return n; });
    }
  };

  // Initialize Google Places Autocomplete when "New address" is selected
  useEffect(() => {
    if (f.loc !== "new" || !addressInputRef.current) return;
    let cancelled = false;

    import('../../utils/googleMaps').then(({ loadGoogleMaps }) => loadGoogleMaps()).then(() => {
      if (cancelled || !addressInputRef.current) return;

      autocompleteRef.current = new window.google.maps.places.Autocomplete(
        addressInputRef.current,
        { types: ['address'], componentRestrictions: { country: 'us' } }
      );

      autocompleteRef.current.addListener('place_changed', () => {
        const place = autocompleteRef.current.getPlace();
        if (!place.address_components) return;

        let streetNumber = '';
        let route = '';
        let city = '';
        let state = '';
        let zipCode = '';

        place.address_components.forEach(component => {
          const types = component.types;
          if (types.includes('street_number')) streetNumber = component.long_name;
          if (types.includes('route')) route = component.long_name;
          if (types.includes('locality')) city = component.long_name;
          else if (!city && types.includes('sublocality_level_1')) city = component.long_name;
          else if (!city && types.includes('sublocality')) city = component.long_name;
          else if (!city && types.includes('postal_town')) city = component.long_name;
          else if (!city && types.includes('administrative_area_level_3')) city = component.long_name;
          if (types.includes('administrative_area_level_1')) state = component.long_name;
          if (types.includes('postal_code')) zipCode = component.long_name;
        });

        const fullAddress = `${streetNumber} ${route}`.trim();
        u("addr", fullAddress);
        u("city", city);
        u("zip", `${state} ${zipCode}`.trim());

        // Capture coordinates for weather monitoring
        if (place.geometry && place.geometry.location) {
          u("latitude", place.geometry.location.lat());
          u("longitude", place.geometry.location.lng());
        }
      });
    });

    return () => {
      cancelled = true;
      if (autocompleteRef.current) {
        window.google.maps.event.clearInstanceListeners(autocompleteRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.loc]);

  const ADS = [
    { id: "event", i: "cal", l: "Event", sb: null, dis: false },
    { id: "shows", i: "film", l: "Shows", sb: "Multiple dates", dis: false },
    { id: "menu", i: "plus", l: "Menu", sb: "Coming Soon", dis: true },
    { id: "sales", i: "tag", l: "Sales/Special", sb: "Coming Soon", dis: true },
  ];
  return (
    <div className="ecn-page">

      {/* Ad Type — collapse to pill once selected */}
      {f.adType ? (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <button className="ecn-bb" onClick={() => handleChange("adType", "")} style={{ background: "rgba(91,184,193,.08)", borderColor: "var(--te)", color: "var(--ted)" }}>
            <I n={ADS.find(a => a.id === f.adType)?.i || "tag"} s={14} c="var(--ted)" w={1.7} />
            {ADS.find(a => a.id === f.adType)?.l || "Ad Type"}
            <span style={{ marginLeft: 6, fontSize: 11, color: "var(--mu)" }}>&times; change</span>
          </button>
          <button className="ecn-bn" onClick={handleNext}>Next →</button>
        </div>
      ) : (
        <div className="ecn-card">
          <div className="ecn-cs"><I n="tag" s={13} c="var(--mu)" w={2} /> Ad Type</div>
          <div className="ecn-atg">
            {ADS.map(t => (
              <div key={t.id} className={`ecn-atc${f.adType === t.id ? " ats" : ""}${t.dis ? " atd" : ""}`} onClick={() => !t.dis && handleChange("adType", t.id)}>
                <div className="ecn-atr"><div className="ecn-atd2" /></div>
                <I n={t.i} s={28} c={f.adType === t.id ? "var(--ted)" : "var(--mu)"} w={1.4} />
                <div className="ecn-at-l">{t.l}</div>
                {t.sb && <div className="ecn-at-s">{t.sb}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {f.adType && <>
      <div className="ecn-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: "var(--ktd-ink, #111827)" }}>Event Information</div>
            <div style={{ fontSize: 12.5, color: "var(--ktd-ink-soft, #6B7280)", marginTop: 2 }}>Update your event details</div>
          </div>
          {editMode && eventId && (
            <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 12px", backgroundColor: "color-mix(in srgb, #F5F3FF var(--ktd-tint, 100%), var(--ktd-panel, #fff))", borderRadius: 8, border: "1px solid color-mix(in srgb, #E9E5FF var(--ktd-tint-line, 100%), var(--ktd-panel, #fff))" }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: "var(--ktd-ink-soft, #6B7280)" }}>Event Code:</span>
              <span style={{ fontFamily: "monospace", fontSize: 14, fontWeight: 700, color: "color-mix(in srgb, #4F46E5 var(--ktd-text-mix, 100%), #fff)", letterSpacing: 1 }}>{f.eventCode || previewEventCode || "Code updates on save"}</span>
              <button
                onClick={() => handleCopyCode(f.eventCode || previewEventCode || "")}
                title={codeCopied ? "Copied!" : "Copy"}
                style={{
                  background: "none",
                  border: "none",
                  padding: 2,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  color: codeCopied ? "#059669" : "var(--ktd-ink-soft, #6B7280)"
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
              </button>
            </div>
          )}
        </div>
        <div className="ecn-fg">
          <label className="ecn-fl">{isS ? "Show name" : "Event name"} *</label>
          <input className={`ecn-fi${errors.name ? " ecn-err" : ""}`} placeholder="Type title" maxLength={50} value={f.name} onChange={e => handleChange("name", e.target.value)} />
          {errors.name && <div className="ecn-err-msg">{errors.name}</div>}
          <div style={{ fontSize: 11.5, color: "var(--mu)", marginTop: 4 }}>{(f.name || "").length}/50 characters</div>
        </div>
        {allBusinesses && allBusinesses.length > 1 && (
          <div className="ecn-fg">
            <label className="ecn-fl">Business *</label>
            <div className="ecn-sw">
              <select
                className="ecn-fs"
                value={selectedBusinessId || ''}
                onChange={e => onBusinessChange && onBusinessChange(e.target.value)}
              >
                {allBusinesses.map(biz => (
                  <option key={biz.linkedBusinessId} value={biz.linkedBusinessId}>
                    {biz.name}{biz.isPayer ? ' (Primary)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ fontSize: 11.5, color: "var(--mu)", marginTop: 4 }}>Which business this event belongs to</div>
          </div>
        )}
        <div className="ecn-fr">
          <div className="ecn-fg" style={{ marginBottom: 0 }}>
            <label className="ecn-fl">Category</label>
            <div className="ecn-sw"><select className="ecn-fs" value={f.cat} onChange={e => u("cat", e.target.value)}>{CATS.map(c => <option key={c}>{c}</option>)}</select></div>
          </div>
          <div className="ecn-fg" style={{ marginBottom: 0 }}>
            <label className="ecn-fl">{isS ? "Typical capacity" : "Expected capacity"}</label>
            <input className="ecn-fi" type="number" placeholder="e.g. 500" value={f.cap} onChange={e => u("cap", e.target.value)} />
          </div>
        </div>
      </div>

      {!isS && (
        <div className="ecn-card">
          <div className="ecn-cs"><I n="clk" s={13} c="var(--mu)" w={2} /> Date &amp; Time</div>
          <div className="ecn-fg">
            <label className="ecn-fl">Event date *</label>
            <div className="ecn-fh">e.g. Thu 21 March, 2026</div>
            <DateField value={f.date} onChange={val => handleChange("date", val)} hasError={!!errors.date} />
            {errors.date && <div className="ecn-err-msg">{errors.date}</div>}
          </div>
          <div className="ecn-fr" style={{ marginBottom: 0 }}>
            <div className="ecn-fg" style={{ marginBottom: 0 }}>
              <label className="ecn-fl">Start time *</label>
              <input className={`ecn-fi${errors.t1 ? " ecn-err" : ""}`} type="time" value={f.t1} onChange={e => handleChange("t1", e.target.value)} />
              {errors.t1 && <div className="ecn-err-msg">{errors.t1}</div>}
            </div>
            <div className="ecn-fg" style={{ marginBottom: 0 }}>
              <label className="ecn-fl">End time *</label>
              <input className={`ecn-fi${errors.t2 ? " ecn-err" : ""}`} type="time" value={f.t2} onChange={e => handleChange("t2", e.target.value)} />
              {errors.t2 && <div className="ecn-err-msg">{errors.t2}</div>}
            </div>
          </div>
        </div>
      )}

      <div className="ecn-card">
        <div className="ecn-cs"><I n="pin" s={13} c="var(--mu)" w={2} /> Details &amp; Location</div>
        <div className="ecn-fg">
          <label className="ecn-fl">Description</label>
          <textarea className="ecn-fta" placeholder="Tell attendees what this is about..." maxLength={300} value={f.desc} onChange={e => u("desc", e.target.value)} />
          <div style={{ fontSize: 11.5, color: "var(--mu)", marginTop: 4 }}>{(f.desc || "").length}/300 characters</div>
        </div>
        <div className="ecn-fg">
          <label className="ecn-fl">Venue name</label>
          <input className="ecn-fi" placeholder="e.g. Panther Stadium" value={f.venue} onChange={e => u("venue", e.target.value.slice(0, 50))} maxLength={50} />
          <div style={{ fontSize: 11, color: 'var(--ktd-ink-mute, #9CA3AF)', marginTop: 4, textAlign: 'right' }}>{(f.venue || '').length}/50</div>
        </div>
        <div className="ecn-fg" style={{ marginBottom: 0 }}>
          <label className="ecn-fl">Location</label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {[{ id: "biz", l: "Business address", s: "Your registered address" }, { id: "new", l: "New address", s: "Enter a specific location" }].map(o => (
            <div key={o.id} className={`ecn-rrow${f.loc === o.id ? " rsel" : ""}`} style={{ marginBottom: 0 }} onClick={() => u("loc", o.id)}>
              <div className="ecn-rci"><div className="ecn-rin" /></div>
              <div><div className="ecn-rl2">{o.l}</div><div className="ecn-rs2">{o.s}</div></div>
            </div>
          ))}
          </div>
        </div>
        {f.loc === "new" && (
          <div style={{ marginTop: 14 }}>
            <div className="ecn-fg"><label className="ecn-fl">Street address</label><input ref={addressInputRef} className="ecn-fi" placeholder="Start typing address..." value={f.addr} onChange={e => u("addr", e.target.value)} /></div>
            <div className="ecn-fr" style={{ marginBottom: 0 }}>
              <div className="ecn-fg" style={{ marginBottom: 0 }}><label className="ecn-fl">City</label><input className="ecn-fi" placeholder="Houston" value={f.city} onChange={e => u("city", e.target.value)} /></div>
              <div className="ecn-fg" style={{ marginBottom: 0 }}><label className="ecn-fl">State &amp; ZIP</label><input className="ecn-fi" placeholder="Texas 77002" value={f.zip} onChange={e => u("zip", e.target.value)} /></div>
            </div>
          </div>
        )}
      </div>

      <div className="ecn-card">
        <div className="ecn-cs"><I n="info" s={13} c="var(--mu)" w={2} /> Event Visibility</div>
        <div className="ecn-vis">
          {[{ id: "public", l: "Public", d: "Visible to all Tabs users" }, { id: "business", l: "Business", d: "Visible to business members only" }, { id: "private", l: "Private", d: "Visible only to invited attendees" }].map(v => (
            <div key={v.id} className={`ecn-visc${f.visibility === v.id ? " vsel" : ""}`} onClick={() => u("visibility", v.id)}>
              <div className="ecn-vrad"><div className="ecn-vdot" /></div>
              <div><div className="ecn-vl">{v.l}</div><div className="ecn-vd">{v.d}</div></div>
            </div>
          ))}
        </div>

        {/* Test Mode toggle — UrbanHTX only */}
        {(localStorage.getItem("username") || "").toLowerCase() === "urbanhtx" && (
          <div style={{ marginTop: 16, padding: '12px 16px', background: f.testMode ? 'rgba(255, 193, 7, 0.08)' : 'rgba(0,0,0,0.02)', border: f.testMode ? '1.5px solid #FFC107' : '1px solid var(--ibr)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }} onClick={() => u("testMode", !f.testMode)}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: f.testMode ? '#F59E0B' : 'var(--tx)' }}>🧪 Test Mode</div>
              <div style={{ fontSize: 11, color: 'var(--mu)', marginTop: 2 }}>Only visible to your account (vsmike2500@gmail.com)</div>
            </div>
            <div style={{ width: 38, height: 22, borderRadius: 11, background: f.testMode ? '#F59E0B' : 'var(--ktd-raised, #ccc)', position: 'relative', transition: 'background 0.2s' }}>
              <div style={{ width: 18, height: 18, borderRadius: '50%', background: 'var(--ktd-panel, #fff)', position: 'absolute', top: 2, left: f.testMode ? 18 : 2, transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }} />
            </div>
          </div>
        )}
      </div>

      <div className="ecn-foot">
        {editMode ? (
          <button className="ecn-del-foot" onClick={onDelete}><I n="trash" s={14} c="#ef4444" w={2} /> Delete</button>
        ) : <div />}
        <button className="ecn-bn" onClick={handleNext}>Next →</button>
      </div>
      </>}
    </div>
  );
}

// ─── SHOW DATES STEP ──────────────────────────────────────────────────────────
const mkDate = () => ({ id: uid(), label: "", date: "", t1: "", t2: "", venue: "", cap: "", notes: "", status: "scheduled", open: true });

function P_ShowDates({ f, u, next, back, maxAdSpaces = 3, existingEventsCount = 0 }) {
  const [dates, setD] = useState(f.showDates?.length ? f.showDates : [mkDate()]);
  const remainingSpaces = Math.max(0, maxAdSpaces - existingEventsCount);
  const sy = d => { setD(d); u("showDates", d); };
  const add = () => sy([...dates, mkDate()]);
  const del = i => dates.length > 1 && sy(dates.filter((_, j) => j !== i));
  const upd = (i, k, v) => sy(dates.map((d, j) => j === i ? { ...d, [k]: v } : d));
  const tog = i => sy(dates.map((d, j) => j === i ? { ...d, open: !d.open } : d));
  const fd = d => d ? new Date(d + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : "No date set";
  const ft = t => { if (!t) return ""; const [h, m] = t.split(":"); const hr = parseInt(h); return `${hr > 12 ? hr - 12 : hr || 12}:${m} ${hr >= 12 ? "PM" : "AM"}`; };
  const SC = [{ v: "scheduled", l: "Scheduled" }, { v: "soldout", l: "Sold Out" }, { v: "completed", l: "Completed" }, { v: "cancelled", l: "Cancelled" }];
  const canNext = dates.some(d => d.date && d.t1 && d.t2);

  const handleNext = () => {
    if (!canNext) {
      toast.error("At least one show date must have a date, start time, and end time");
      return;
    }
    if (dates.length > remainingSpaces && remainingSpaces > 0 && remainingSpaces !== Infinity) {
      toast.error(`Your plan allows ${maxAdSpaces} total ad spaces. You have ${existingEventsCount} existing events, so you can add up to ${remainingSpaces} show dates.`);
      return;
    }
    next();
  };

  return (
    <div className="ecn-page">
      <button className="ecn-bb" style={{ marginBottom: 20 }} onClick={back}><I n="chevL" s={13} w={2.5} /> Go back</button>

      {dates.length > 0 && maxAdSpaces !== Infinity && (
        <div className="ecn-sbar">
          {[{ v: dates.length, l: "Total Dates" }, { v: dates.filter(d => d.status === "scheduled").length, l: "Scheduled" }, { v: `${remainingSpaces - dates.length >= 0 ? remainingSpaces - dates.length : 0}`, l: "Remaining Spaces" }, { v: maxAdSpaces, l: "Plan Capacity" }].map(s => (
            <div key={s.l} className="ecn-sbi"><div className="ecn-sbv">{s.v}</div><div className="ecn-sbl">{s.l}</div></div>
          ))}
        </div>
      )}
      {dates.length > 0 && maxAdSpaces === Infinity && (
        <div className="ecn-sbar">
          {[{ v: dates.length, l: "Total Dates" }, { v: dates.filter(d => d.status === "scheduled").length, l: "Scheduled" }, { v: "∞", l: "Plan Capacity" }].map(s => (
            <div key={s.l} className="ecn-sbi"><div className="ecn-sbv">{s.v}</div><div className="ecn-sbl">{s.l}</div></div>
          ))}
        </div>
      )}

      {dates.map((d, i) => (
        <div key={d.id} className="ecn-sdcard">
          <div className="ecn-sdhd" onClick={() => tog(i)}>
            <div className="ecn-sdnum">{i + 1}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="ecn-sdtitle">{d.label || (d.date ? fd(d.date) : `Date ${i + 1}`)}</div>
              <div className="ecn-sdsub">{[d.date ? fd(d.date) : null, d.t1 && d.t2 ? `${ft(d.t1)} \u2013 ${ft(d.t2)}` : null, d.venue || null].filter(Boolean).join(" \u00B7 ") || "No details yet"}</div>
            </div>
            <span className={`ecn-schip ${d.status === "scheduled" ? "ecn-sch-sc" : d.status === "soldout" ? "ecn-sch-so" : "ecn-sch-dn"}`}>{SC.find(s => s.v === d.status)?.l}</span>
            {dates.length > 1 && <button className="ecn-sddel" onClick={e => { e.stopPropagation(); del(i); }}>{"\u2715"}</button>}
            <span className={`ecn-sdc${d.open ? " op" : ""}`}><I n="chev" s={16} c="var(--mu)" w={2} /></span>
          </div>
          {d.open && (
            <div className="ecn-sdbd">
              <div style={{ height: 14 }} />
              <div className="ecn-fg">
                <label className="ecn-fl">Label <span style={{ color: "var(--mu)", fontWeight: 500 }}>(optional)</span></label>
                <input className="ecn-fi" placeholder='e.g. Opening Night' value={d.label} onChange={e => upd(i, "label", e.target.value)} />
              </div>
              <div className="ecn-fr">
                <div className="ecn-fg" style={{ marginBottom: 0 }}><label className="ecn-fl">Date *</label><DateField value={d.date} onChange={val => upd(i, "date", val)} /></div>
                <div className="ecn-fg" style={{ marginBottom: 0 }}>
                  <label className="ecn-fl">Status</label>
                  <div className="ecn-sw"><select className="ecn-fs" value={d.status} onChange={e => upd(i, "status", e.target.value)}>{SC.map(s => <option key={s.v} value={s.v}>{s.l}</option>)}</select></div>
                </div>
              </div>
              <div style={{ height: 13 }} />
              <div className="ecn-fr">
                <div className="ecn-fg" style={{ marginBottom: 0 }}><label className="ecn-fl">Start time *</label><input className="ecn-fi" type="time" value={d.t1} onChange={e => upd(i, "t1", e.target.value)} /></div>
                <div className="ecn-fg" style={{ marginBottom: 0 }}><label className="ecn-fl">End time *</label><input className="ecn-fi" type="time" value={d.t2} onChange={e => upd(i, "t2", e.target.value)} /></div>
              </div>
              <div style={{ height: 13 }} />
              <div className="ecn-fr">
                <div className="ecn-fg" style={{ marginBottom: 0 }}><label className="ecn-fl">Venue</label><input className="ecn-fi" placeholder="e.g. Panther Stadium" value={d.venue} onChange={e => upd(i, "venue", (e.target.value || '').slice(0, 50))} maxLength={50} /></div>
                <div className="ecn-fg" style={{ marginBottom: 0 }}><label className="ecn-fl">Capacity</label><input className="ecn-fi" type="number" placeholder="500" value={d.cap} onChange={e => upd(i, "cap", e.target.value)} /></div>
              </div>
              <div style={{ height: 13 }} />
              <div className="ecn-fg" style={{ marginBottom: 0 }}>
                <label className="ecn-fl">Notes <span style={{ color: "var(--mu)", fontWeight: 500 }}>(optional)</span></label>
                <input className="ecn-fi" placeholder="e.g. VIP doors open early" value={d.notes} onChange={e => upd(i, "notes", e.target.value)} />
              </div>
            </div>
          )}
        </div>
      ))}

      <button className="ecn-sdadd" onClick={() => {
        if (dates.length >= remainingSpaces && remainingSpaces > 0 && remainingSpaces !== Infinity) {
          toast.warning(`Your plan allows ${maxAdSpaces} ad spaces total. You've used ${existingEventsCount} already.`);
          return;
        }
        add();
      }} style={dates.length >= remainingSpaces && remainingSpaces > 0 && remainingSpaces !== Infinity ? { opacity: 0.5, cursor: "not-allowed" } : {}}><I n="plus" s={15} c="var(--ted)" w={2} /> Add another date {remainingSpaces > 0 && remainingSpaces !== Infinity ? `(${Math.max(0, remainingSpaces - dates.length)} remaining)` : ""}</button>
      <div className="ecn-foot">
        <button className="ecn-bb" onClick={back}><I n="chevL" s={13} w={2.5} /> Go back</button>
        <button className="ecn-bn" onClick={handleNext}>Next →</button>
      </div>
    </div>
  );
}

// ─── MEDIA ────────────────────────────────────────────────────────────────────
function P_Media({ f, u, next, back, steps, stepNum }) {
  const ref = useRef();
  const [showLightbox, setShowLightbox] = useState(false);
  const pick = e => { const fl = e.target.files[0]; if (fl) u("media", URL.createObjectURL(fl)); u("mediaFile", fl); };
  return (
    <div className="ecn-page">
      <button className="ecn-bb" style={{ marginBottom: 20 }} onClick={back}><I n="chevL" s={13} w={2.5} /> Go back</button>
      <div className="ecn-card">
        <div className="ecn-cs"><I n="img" s={13} c="var(--mu)" w={2} /> Advertisement Image</div>
        <div className={`ecn-upl${f.media ? " hi" : ""}`} onClick={() => !f.media && ref.current.click()}
          onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); const fl = e.dataTransfer.files[0]; if (fl) { u("media", URL.createObjectURL(fl)); u("mediaFile", fl); } }}>
          {f.media
            ? <><img src={f.media} alt="preview" style={{ cursor: 'pointer' }} onClick={e => { e.stopPropagation(); setShowLightbox(true); }} /><button className="ecn-upl-del" onClick={e => { e.stopPropagation(); u("media", ""); u("mediaFile", null); }}>{"\u2715"}</button></>
            : <><I n="up" s={34} c="var(--mu)" w={1.4} /><div className="ecn-upl-tx">Drag & drop or <span className="ecn-upl-lk">browse</span></div><div className="ecn-upl-hi">JPG &middot; PNG &middot; GIF &middot; Max 10 MB</div></>
          }
          <input ref={ref} type="file" accept="image/*" style={{ display: "none" }} onChange={pick} />
        </div>
      </div>
      <div className="ecn-foot">
        <button className="ecn-bb" onClick={back}><I n="chevL" s={13} w={2.5} /> Go back</button>
        <button className="ecn-bn" onClick={next}>Next →</button>
      </div>
      {showLightbox && f.media && ReactDOM.createPortal(
        <div
          onClick={() => setShowLightbox(false)}
          style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center',
            justifyContent: 'center', zIndex: 99999, cursor: 'pointer',
            animation: 'ecnFadeIn .2s ease',
          }}
        >
          <img
            src={f.media}
            alt="Event preview"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '90vw', maxHeight: '85vh', borderRadius: 12,
              boxShadow: '0 20px 60px rgba(0,0,0,0.4)', cursor: 'default',
              objectFit: 'contain',
            }}
          />
          <button
            onClick={() => setShowLightbox(false)}
            style={{
              position: 'absolute', top: 20, right: 20, width: 36, height: 36,
              borderRadius: '50%', background: 'rgba(255,255,255,0.15)', border: 'none',
              color: '#fff', fontSize: 20, fontWeight: 700, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              backdropFilter: 'blur(4px)',
            }}
          >
            ✕
          </button>
        </div>,
        document.body
      )}
    </div>
  );
}

// ─── NUMERIC INPUT SANITIZERS ─────────────────────────────────────────────────
// <input type="number"> still accepts "01", "-5" and "1e5", so sanitize what lands in state.

// Whole numbers only: strips signs, decimals and leading zeros ("01" -> "1", "-5" -> "5").
// A lone "0" is kept so the validator can explain the minimum instead of the field going blank.
const intOnly = v => {
  const d = String(v ?? "").replace(/\D/g, "");
  return d.replace(/^0+(?=\d)/, "");
};

// Positive decimals only: one decimal point, max 2 places, no sign ("-05.999" -> "5.99").
const decOnly = v => {
  let s = String(v ?? "").replace(/[^\d.]/g, "");
  const dot = s.indexOf(".");
  if (dot !== -1) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, "");
  s = s.replace(/^0+(?=\d)/, "");
  if (s.startsWith(".")) s = "0" + s;
  const [whole, frac] = s.split(".");
  return frac !== undefined ? `${whole}.${frac.slice(0, 2)}` : whole;
};

// Stops "-", "+" and exponent keys before the browser turns the field into an unreadable value.
const blockNonNumericKeys = allowDecimal => e => {
  if (["e", "E", "+", "-"].includes(e.key) || (!allowDecimal && e.key === ".")) e.preventDefault();
};

// ─── TICKETING ────────────────────────────────────────────────────────────────
function P_Ticketing({ f, u, next, back, steps, stepNum }) {
  const TT = [
    { id: "tabs", i: "tkt", l: "Tickets with Tabs", s: "Sell through MyTabs" },
    { id: "ext", i: "link", l: "External Link", s: "Link to another platform" },
    { id: "none", i: "ban", l: "No Tickets", s: "Free entry" },
  ];
  const [tix, setTix] = useState(f.tickets?.length ? f.tickets : [{ id: uid(), type: "General Admission", price: "", qty: "", max: "10", desc: "", showDateId: "all" }]);
  const [act, setAct] = useState(0);
  const [showTestModal, setShowTestModal] = useState(false);
  const [testPurchaseUrl, setTestPurchaseUrl] = useState('');
  // Per-ticket, per-field validation errors: { [ticketId]: { type, customName, price, qty } }
  const [tixErrs, setTixErrs] = useState({});
  const sy = t => { setTix(t); u("tickets", t); };
  const add = () => { const t = [...tix, { id: uid(), type: "", price: "", qty: "", max: "10", desc: "", showDateId: "all" }]; sy(t); setAct(t.length - 1); };
  const del = i => { const rm = tix[i]; if (tix.length === 1) return; const t = tix.filter((_, j) => j !== i); sy(t); setAct(Math.min(act, t.length - 1)); if (rm?.id) setTixErrs(p => { const n = { ...p }; delete n[rm.id]; return n; }); };
  const upd = (i, k, v) => {
    const id = tix[i]?.id;
    sy(tix.map((ti, j) => {
      if (j !== i) return ti;
      if (k === "type" && v === "Free") return { ...ti, type: v, price: "0" }; // a Free ticket costs $0
      if (k === "type" && ti.type === "Free" && v !== "Free") return { ...ti, type: v, price: "" }; // leaving Free: set a price
      return { ...ti, [k]: v };
    }));
    // Clear the field's error as soon as the user edits it
    if (id && tixErrs[id]?.[k]) setTixErrs(p => { const fe = { ...p[id] }; delete fe[k]; const n = { ...p }; if (Object.keys(fe).length) n[id] = fe; else delete n[id]; return n; });
  };
  const tk = tix[act] || {};
  const ae = tixErrs[tk.id] || {};
  const ticketLabel = (t, i) => (t.type === "Custom" && t.customName ? t.customName : (t.type || `Ticket ${i + 1}`));

  // Validate every ticket and return { errors, firstBadIndex, summary }
  const validateTix = () => {
    const errors = {};
    // Two tickets with the same title AND price are one ticket to the server (its limit and total are shared): not allowed.
    const seen = new Map();
    const dupKey = (t, i) => `${ticketLabel(t, i).trim().toLowerCase()}|${Math.round((parseFloat(t.price) || 0) * 100)}`;
    tix.forEach(t => {
      const fe = {};
      if (!t.type) fe.type = "Select a ticket title";
      if (t.type === "Custom" && !t.customName?.trim()) fe.customName = "Enter a name for this custom ticket";
      if (t.price === "" || t.price === null || t.price === undefined) fe.price = "Price is required";
      else if (isNaN(parseFloat(t.price)) || parseFloat(t.price) < 0) fe.price = "Price must be $0 (free) or more";
      else if (t.type === "Free" && parseFloat(t.price) > 0) fe.price = "A ticket titled Free must cost $0";
      if (t.qty === "" || t.qty === null || t.qty === undefined) fe.qty = "Total tickets for sale is required";
      else if (isNaN(parseInt(t.qty, 10)) || parseInt(t.qty, 10) <= 0) fe.qty = "Total tickets for sale must be at least 1";
      const maxN = parseInt(t.max, 10);
      if (t.max === "" || t.max === null || t.max === undefined) fe.max = "Max per customer is required";
      else if (isNaN(maxN) || maxN <= 0) fe.max = "Max per customer must be at least 1";
      else if (!fe.qty && maxN > parseInt(t.qty, 10)) fe.max = `Cannot exceed the ${parseInt(t.qty, 10)} tickets for sale`;
      const i = tix.indexOf(t);
      if (t.type && !fe.type && !fe.customName && !fe.price) {
        const k = dupKey(t, i);
        if (seen.has(k)) fe.type = `Another ticket is already "${ticketLabel(t, i)}" at $${(parseFloat(t.price) || 0).toFixed(2)}. Change the name or the price.`;
        else seen.set(k, i);
      }
      if (Object.keys(fe).length) errors[t.id] = fe;
    });
    const firstBadIndex = tix.findIndex(t => errors[t.id]);
    const bad = firstBadIndex >= 0 ? tix[firstBadIndex] : null;
    const FIELD_NAMES = { type: "title", customName: "custom name", price: "price", qty: "total tickets for sale", max: "max per customer" };
    let summary = "";
    if (bad) {
      const badFields = Object.keys(errors[bad.id]);
      const who = `"${ticketLabel(bad, firstBadIndex)}" (ticket ${firstBadIndex + 1} of ${tix.length})`;
      // One problem reads better as the exact message; several reads better as a field list
      summary = badFields.length === 1
        ? `${who}: ${errors[bad.id][badFields[0]]}`
        : `${who} needs attention: ${badFields.map(k => FIELD_NAMES[k]).join(", ")}`;
    }
    return { errors, firstBadIndex, summary, count: Object.keys(errors).length };
  };
  const p = parseFloat(tk.price) || 0;
  const isFree = tk.price !== "" && tk.price !== null && tk.price !== undefined && p === 0; // a $0 ticket: free, no fees
  const tax = p * 0.0825; // estimate at 8.25%, the rate the ticket page uses; the real tax is worked out at checkout
  const s2 = p + tax;
  // The fee schedule is locked at the event's PUBLISH time. For an existing event
  // resolve by its publishedAt (else createdAt); for a brand-new event this is today.
  // NOT the scheduled (possibly far-future) event date.
  const feeScheduleDate = resolveScheduleDate({ publishedAt: f.publishedAt, createdAt: f.createdAt });
  const feeLabel = ticketFeeLabel(feeScheduleDate);
  // Tabs fee basis is the ticket subtotal (the price), not price+tax; preview is a
  // single ticket.
  const tf = isFree ? 0 : computeTabsFee(p, 1, feeScheduleDate);
  const sf = isFree ? 0 : s2 * 0.029 + 0.30;
  const pays = s2 + tf + sf;
  const $n = n => n > 0 ? `$${n.toFixed(2)}` : "$0.00";
  const fd = d => d ? new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "\u2014";
  const ft = t => { if (!t) return "\u2014"; const [h, m] = t.split(":"); const hr = parseInt(h); return `${hr > 12 ? hr - 12 : hr || 12}:${m} ${hr >= 12 ? "PM" : "AM"}`; };

  const isShows = f.adType === "shows" && f.showDates?.length > 0;
  const getShowLabel = (dateId) => {
    if (dateId === "all" || !dateId) return "All Dates";
    const sd = f.showDates?.find(d => d.id === dateId);
    if (!sd) return "All Dates";
    return sd.label || (sd.date ? fd(sd.date) : "Unnamed Date");
  };

  return (
    <div className={`ecn-page${f.tickType === "tabs" ? " ecn-page-w" : ""}`}>
      {/* If type is selected, show compact pill + go back on same line */}
      {f.tickType ? (
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
          <button className="ecn-bb" onClick={back}><I n="chevL" s={13} w={2.5} /> Go back</button>
          <button className="ecn-bb" onClick={() => u("tickType", "")} style={{ background: "rgba(91,184,193,.08)", borderColor: "var(--te)", color: "var(--ted)" }}>
            <I n={TT.find(t => t.id === f.tickType)?.i || "tkt"} s={14} c="var(--ted)" w={1.7} />
            {TT.find(t => t.id === f.tickType)?.l || "Ticketing"}
            <span style={{ marginLeft: 6, fontSize: 11, color: "var(--mu)" }}>&times; change</span>
          </button>
        </div>
      ) : (
        <>
          <button className="ecn-bb" style={{ marginBottom: 20 }} onClick={back}><I n="chevL" s={13} w={2.5} /> Go back</button>
          <div className="ecn-card">
            <div className="ecn-cs"><I n="tkt" s={13} c="var(--mu)" w={2} /> Ticketing Type</div>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              {TT.map(t => (
                <div key={t.id} className={`ecn-atc${f.tickType === t.id ? " ats" : ""}`} style={{ maxWidth: 190 }} onClick={() => u("tickType", t.id)}>
                  <div className="ecn-atr"><div className="ecn-atd2" /></div>
                  <I n={t.i} s={28} c={f.tickType === t.id ? "var(--ted)" : "var(--mu)"} w={1.4} />
                  <div className="ecn-at-l">{t.l}</div>
                  <div className="ecn-at-s">{t.s}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {f.tickType === "ext" && (
        <div className="ecn-card">
          <div className="ecn-fg">
            <label className="ecn-fl">Link name</label>
            <div className="ecn-fh">e.g. Buy tickets on Eventbrite</div>
            <input className="ecn-fi" placeholder="Buy tickets" value={f.extName || ""} onChange={e => u("extName", e.target.value.slice(0, 50))} maxLength={50} />
            <div style={{ fontSize: 11, color: 'var(--ktd-ink-mute, #9CA3AF)', marginTop: 4, textAlign: 'right' }}>{(f.extName || '').length}/50</div>
          </div>
          <div className="ecn-fg" style={{ marginBottom: 0 }}>
            <label className="ecn-fl">External ticketing URL</label>
            <input className="ecn-fi" placeholder="https://eventbrite.com/your-event" value={f.extUrl || ""} onChange={e => u("extUrl", e.target.value)} />
          </div>
        </div>
      )}

      {f.tickType === "none" && (
        <div className="ecn-card">
          <div className="ecn-fg" style={{ marginBottom: 0 }}>
            <label className="ecn-fl">Entry label</label>
            <div className="ecn-fh">Customize what attendees see (e.g. "Free Entry", "RSVP Required", "Open Door")</div>
            <input className="ecn-fi" placeholder="Free Entry" value={f.freeName || ""} onChange={e => u("freeName", e.target.value.slice(0, 50))} maxLength={50} />
            <div style={{ fontSize: 11, color: 'var(--ktd-ink-mute, #9CA3AF)', marginTop: 4, textAlign: 'right' }}>{(f.freeName || '').length}/50</div>
          </div>
        </div>
      )}

      {f.tickType === "tabs" && (
        <div className="ecn-tkt-grid">
          {/* LEFT: Ticket list */}
          <div>
            <div style={{ fontSize: 10.5, fontWeight: 800, color: "var(--mu)", letterSpacing: ".7px", textTransform: "uppercase", marginBottom: 9 }}>Tickets ({tix.length})</div>
            <div className="ecn-tc">
              {tix.map((t, i) => (
                <div key={t.id} className={`ecn-trow${act === i ? " tsel" : ""}${tixErrs[t.id] ? " terr" : ""}`} onClick={() => setAct(i)}>
                  <I n="tkt" s={14} c={tixErrs[t.id] ? "#ef4444" : (act === i ? "var(--te)" : "var(--mu)")} w={1.7} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="ecn-tn">{ticketLabel(t, i)}</div>
                    <div className="ecn-tm">
                      {tixErrs[t.id]
                        ? `${Object.keys(tixErrs[t.id]).length} issue${Object.keys(tixErrs[t.id]).length > 1 ? "s" : ""} to fix`
                        : (isShows ? getShowLabel(t.showDateId) : (t.price ? `$${t.price}` : "No price"))}
                    </div>
                  </div>
                  {tixErrs[t.id] && <span className="ecn-terr-dot" title="This ticket has missing fields" aria-hidden="true">!</span>}
                  {tix.length > 1 && <button className="ecn-tdel" onClick={e => { e.stopPropagation(); del(i); }}>{"\u2715"}</button>}
                </div>
              ))}
              <button className="ecn-tadd" onClick={add}><I n="plus" s={14} c="var(--ted)" w={2} /> Add another</button>
            </div>
          </div>

          {/* MIDDLE: Ticket form */}
          <div>
            <div className="ecn-tform">
              <div className="ecn-fg"><label className="ecn-fl">Ticket title</label>
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  {(tk.type === "Custom" || (tk.type && !TKTS.includes(tk.type))) && (
                    <input className={`ecn-fi${ae.customName ? " ferr" : ""}`} style={{ flex: 1 }} placeholder="Custom ticket name" aria-invalid={!!ae.customName} value={tk.customName || (TKTS.includes(tk.type) ? "" : tk.type) || ""} onChange={e => upd(act, "customName", e.target.value)} />
                  )}
                  <div className="ecn-sw" style={{ flex: (tk.type === "Custom" || (tk.type && !TKTS.includes(tk.type))) ? "0 0 160px" : "1" }}><select className={`ecn-fs${ae.type ? " ferr" : ""}`} aria-invalid={!!ae.type} value={TKTS.includes(tk.type) ? tk.type : (tk.type ? "Custom" : "")} onChange={e => upd(act, "type", e.target.value)}><option value="">Select type</option>{TKTS.map(t => <option key={t}>{t}</option>)}</select></div>
                </div>
                {(ae.type || ae.customName) && <div className="ecn-ferr" role="alert">{"\u26A0"} {ae.type || ae.customName}</div>}
              </div>
              {isShows && (
                <div className="ecn-fg">
                  <label className="ecn-fl">Show Date *</label>
                  <div className="ecn-sw">
                    <select className="ecn-fs" value={tk.showDateId || "all"} onChange={e => upd(act, "showDateId", e.target.value)}>
                      <option value="all">All Dates</option>
                      {f.showDates.map(sd => (
                        <option key={sd.id} value={sd.id}>{sd.label || (sd.date ? fd(sd.date) : `Date ${f.showDates.indexOf(sd) + 1}`)} {sd.venue ? `\u2014 ${sd.venue}` : ""}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
              <div className="ecn-fg"><label className="ecn-fl">Price (USD)</label><input className={`ecn-fi${ae.price ? " ferr" : ""}`} type="number" min="0" step="0.01" inputMode="decimal" placeholder="0.00" aria-invalid={!!ae.price} value={tk.price} readOnly={tk.type === "Free"} onKeyDown={blockNonNumericKeys(true)} onChange={e => upd(act, "price", decOnly(e.target.value))} />{ae.price ? <div className="ecn-ferr" role="alert">{"\u26A0"} {ae.price}</div> : <div style={{ marginTop: 6, fontSize: 11.5, lineHeight: 1.4, color: "var(--mu)" }}>Enter 0 for a free ticket: no fees, and the customer does not pay.</div>}</div>
              <div className="ecn-fr">
                <div className="ecn-fg" style={{ marginBottom: 0 }}><label className="ecn-fl">Total tickets for sale</label><input className={`ecn-fi${ae.qty ? " ferr" : ""}`} type="number" min="1" step="1" inputMode="numeric" placeholder="100" aria-invalid={!!ae.qty} value={tk.qty} onKeyDown={blockNonNumericKeys(false)} onChange={e => upd(act, "qty", intOnly(e.target.value))} />{ae.qty && <div className="ecn-ferr" role="alert">{"\u26A0"} {ae.qty}</div>}</div>
                <div className="ecn-fg" style={{ marginBottom: 0 }}><label className="ecn-fl">Max per customer</label><input className={`ecn-fi${ae.max ? " ferr" : ""}`} type="number" min="1" step="1" inputMode="numeric" placeholder="10" aria-invalid={!!ae.max} value={tk.max} onKeyDown={blockNonNumericKeys(false)} onChange={e => upd(act, "max", intOnly(e.target.value))} />{ae.max && <div className="ecn-ferr" role="alert">{"\u26A0"} {ae.max}</div>}</div>
              </div>
              <div style={{ marginTop: 6, fontSize: 11.5, lineHeight: 1.4, color: "var(--mu)" }}>Max per customer is for the whole event, not one order: tickets a customer already bought count toward it.</div>
              <div className="ecn-fg" style={{ marginTop: 13, marginBottom: 0 }}>
                <label className="ecn-fl">Description <span style={{ color: "var(--mu)", fontWeight: 500 }}>(optional)</span></label>
                <textarea className="ecn-fta" style={{ minHeight: 60 }} placeholder="e.g., Includes entry and one drink" value={tk.desc} onChange={e => upd(act, "desc", e.target.value)} />
              </div>
            </div>
          </div>

          {/* RIGHT: Ticket preview */}
          <div>
            <div className="ecn-pc" style={{ marginTop: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 12 }}><I n="tkt" s={14} c="var(--ted)" w={2} /><span style={{ fontSize: 11, fontWeight: 900, color: "var(--ted)", letterSpacing: .5 }}>TABS TICKETS</span></div>
              <div className="ecn-pl">EVENT</div>
              <div className="ecn-pv" style={{ display: "flex", justifyContent: "space-between" }}><span>{f.name || "\u2014"}</span>{tk.type && <span className="ecn-bdg ecn-bt2">{tk.type === "Custom" && tk.customName ? tk.customName : tk.type}</span>}</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div><div className="ecn-pl">DATE</div><div className="ecn-pv" style={{ fontSize: 12.5 }}>{isShows ? (tk.showDateId && tk.showDateId !== "all" ? fd(f.showDates?.find(d => d.id === tk.showDateId)?.date) : "All Dates") : fd(f.date)}</div></div>
                <div><div className="ecn-pl">TIME</div><div className="ecn-pv" style={{ fontSize: 12.5 }}>{isShows ? (tk.showDateId && tk.showDateId !== "all" ? ft(f.showDates?.find(d => d.id === tk.showDateId)?.t1) : "Varies") : ft(f.t1)}</div></div>
              </div>
              <div className="ecn-pl">LOCATION</div><div className="ecn-pv" style={{ fontSize: 12.5 }}>{isShows && tk.showDateId && tk.showDateId !== "all" ? (f.showDates?.find(d => d.id === tk.showDateId)?.venue || f.venue || "\u2014") : (f.venue || "\u2014")}</div>
              <div className="ecn-fdv" />
              <div className="ecn-fee"><span>Ticket Price:</span><span>{$n(p)}</span></div>
              <div className="ecn-fee"><span>Tax (estimate):</span><span>{$n(tax)}</span></div>
              <div className="ecn-fdv" />
              <div className="ecn-fee"><span>Subtotal:</span><span>{$n(s2)}</span></div>
              <div className="ecn-fee"><span>{feeLabel}:</span><span>{$n(tf)}</span></div>
              <div className="ecn-fee"><span>Stripe Fee (~2.9% + $0.30):</span><span>{$n(sf)}</span></div>
              <div className="ecn-fdv" />
              <div className="ecn-fee fb"><span>Customer Pays:</span><span>{isFree ? "Free" : $n(pays)}</span></div>
              <div className="ecn-fee fg2"><span>You Receive:</span><span>{$n(p)}</span></div>
              <button className="ecn-tbtn" onClick={() => {
                if (!f.name) { toast.error("Please enter an event name first"); return; }
                const urlParams = new URLSearchParams({
                  test: 'true', admin: 'true', theme: 'light', lang: 'english',
                  preview: 'true', waitForData: 'true', eventId: 'test-preview',
                  eventName: encodeURIComponent(f.name || 'Test Event'), previewMode: 'true'
                });
                const token = localStorage.getItem("idToken");
                if (token) urlParams.set('userToken', token);
                const ticketUrl = `https://ticket.keeptabs.app/?${urlParams.toString()}#/preview`;
                setTestPurchaseUrl(ticketUrl);
                setShowTestModal(true);
                toast.success("Opening ticketing preview...");
                const sendData = () => {
                  const iframe = document.getElementById('ecn-test-iframe');
                  if (iframe && iframe.contentWindow) {
                    iframe.contentWindow.postMessage({
                      type: 'MYTABS_PREVIEW_DATA',
                      eventData: {
                        id: 'test-preview', name: f.name, description: f.desc || '',
                        startDate: f.date ? moment(f.date + "T" + (f.t1 || "00:00")).toISOString() : new Date().toISOString(),
                        endDate: f.date ? moment(f.date + "T" + (f.t2 || "23:59")).toISOString() : new Date().toISOString(),
                        tickets: tix.map(t => ({ option: 'Tabs Tickets', type: t.type, price: t.price, quantity: t.qty, maxPerPurchase: parseInt(t.max) || 10, description: t.desc })),
                        hasTickets: true, ticketType: 'tabs',
                        imagePreview: f.media || null, testMode: true, adminTest: true
                      }
                    }, 'https://ticket.keeptabs.app');
                  }
                };
                setTimeout(sendData, 1000);
                setTimeout(sendData, 2000);
                setTimeout(sendData, 3000);
              }}><I n="chk" s={13} c="#fff" w={2.5} />&nbsp; {isFree ? "Test Get Free Ticket" : <>Test Purchase — {$n(pays)}</>}</button>
            </div>
          </div>
        </div>
      )}

      {/* Test Purchase Modal */}
      {showTestModal && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999 }} onClick={() => { setShowTestModal(false); setTestPurchaseUrl(''); }}>
          <div style={{ width: 420, height: 750, backgroundColor: "#1a1a1a", borderRadius: 25, padding: 12, display: "flex", flexDirection: "column", boxShadow: "0 20px 40px rgba(0,0,0,.3)" }} onClick={e => e.stopPropagation()}>
            {/* Phone notch */}
            <div style={{ height: 30, display: "flex", justifyContent: "center", alignItems: "center", position: "relative" }}>
              <div style={{ width: 120, height: 20, backgroundColor: "#000", borderRadius: 10 }} />
              <button onClick={() => { setShowTestModal(false); setTestPurchaseUrl(''); }} style={{ position: "absolute", right: 5, top: 2, background: "none", border: "none", color: "#fff", fontSize: 18, cursor: "pointer", padding: 4 }}>{"\u2715"}</button>
            </div>
            {/* Phone screen */}
            <div style={{ flex: 1, backgroundColor: "var(--ktd-panel, #fff)", borderRadius: 15, overflow: "hidden" }}>
              {testPurchaseUrl && (
                <iframe
                  id="ecn-test-iframe"
                  src={testPurchaseUrl}
                  title="Test purchase preview"
                  style={{ width: "100%", height: "100%", border: "none" }}
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-top-navigation"
                  onLoad={() => {
                    setTimeout(() => {
                      const iframe = document.getElementById('ecn-test-iframe');
                      if (iframe && iframe.contentWindow) {
                        iframe.contentWindow.postMessage({
                          type: 'MYTABS_PREVIEW_DATA',
                          eventData: {
                            id: 'test-preview', name: f.name, description: f.desc || '',
                            startDate: f.date ? moment(f.date + "T" + (f.t1 || "00:00")).toISOString() : new Date().toISOString(),
                            endDate: f.date ? moment(f.date + "T" + (f.t2 || "23:59")).toISOString() : new Date().toISOString(),
                            tickets: tix.map(t => ({ option: 'Tabs Tickets', type: t.type, price: t.price, quantity: t.qty, maxPerPurchase: parseInt(t.max) || 10, description: t.desc })),
                            hasTickets: true, ticketType: 'tabs',
                            imagePreview: f.media || null, testMode: true, adminTest: true
                          }
                        }, 'https://ticket.keeptabs.app');
                      }
                    }, 500);
                  }}
                />
              )}
            </div>
            {/* Phone bottom */}
            <div style={{ height: 20, borderRadius: "0 0 15px 15px" }} />
          </div>
        </div>
      )}

      <div className="ecn-foot">
        <button className="ecn-bb" onClick={back}><I n="chevL" s={13} w={2.5} /> Go back</button>
        <button className="ecn-bn" onClick={() => {
          if (!f.tickType) { toast.error("Please select a ticketing type"); return; }
          if (f.tickType === "tabs") {
            const { errors, firstBadIndex, summary, count } = validateTix();
            if (firstBadIndex >= 0) {
              setTixErrs(errors);
              setAct(firstBadIndex);          // jump to the offending ticket
              toast.error(count > 1 ? `${summary} — ${count - 1} other ticket${count > 2 ? "s" : ""} also need${count === 2 ? "s" : ""} attention` : summary);
              // Scroll the highlighted field into view once the panel re-renders
              setTimeout(() => document.querySelector(".ecn-tform .ferr")?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
              return;
            }
            setTixErrs({});
          }
          if (f.tickType === "ext" && !f.extUrl) { toast.error("Please enter an external ticketing URL"); return; }
          next();
        }}>Next →</button>
      </div>
    </div>
  );
}

// ─── WEATHER PREVIEW ──────────────────────────────────────────────────────────
const SEVERITY_ORDER = { Extreme: 0, Severe: 1, Moderate: 2, Minor: 3 };
const STATUS_STYLES = {
  Normal: { bg: "color-mix(in srgb, #e6f9ed var(--ktd-tint, 100%), var(--ktd-panel, #fff))", color: "color-mix(in srgb, #22863a var(--ktd-text-mix, 100%), #fff)", label: "Normal" },
  Weather_Advisory: { bg: "color-mix(in srgb, #fff8e1 var(--ktd-tint, 100%), var(--ktd-panel, #fff))", color: "#f59e0b", label: "Advisory" },
  Weather_Watch: { bg: "color-mix(in srgb, #fff3e0 var(--ktd-tint, 100%), var(--ktd-panel, #fff))", color: "#f97316", label: "Watch" },
  Severe_Weather_Warning: { bg: "color-mix(in srgb, #fde8e8 var(--ktd-tint, 100%), var(--ktd-panel, #fff))", color: "#ef4444", label: "Severe Warning" },
};

function P_Weather({ f, u, next, back, goTo, steps, stepNum }) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [bizCoords, setBizCoords] = useState(null);

  // Resolve coordinates when not explicitly set — either from business or by geocoding the form address
  useEffect(() => {
    if (f.latitude && f.longitude) return; // Already have coordinates
    let cancelled = false;

    const resolve = async () => {
      // Case 1: loc === "biz" — resolve from business record
      if (f.loc === "biz") {
        try {
          const token = localStorage.getItem("idToken");
          if (!token) return;
          const base64Url = token.split(".")[1];
          const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
          const userId = JSON.parse(decodeURIComponent(atob(base64).split("").map(c => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join("")))["custom:user_id"];
          const selectedBizId = sessionStorage.getItem("selectedBusinessId") || undefined;
          const bizRes = await getBusiness(userId, selectedBizId);
          const biz = bizRes?.data || bizRes;
          if (!cancelled && biz?.latitude && biz?.longitude) {
            setBizCoords({ latitude: biz.latitude, longitude: biz.longitude });
            return;
          } else if (!cancelled && biz?.address1 && biz?.city) {
            // Business has address but no coordinates — geocode client-side
            try {
              const { loadGoogleMaps } = await import('../../utils/googleMaps');
              await loadGoogleMaps();
              const geocoder = new window.google.maps.Geocoder();
              const fullAddress = `${biz.address1}, ${biz.city}, ${biz.state || ''}, USA`;
              geocoder.geocode({ address: fullAddress }, (results, status) => {
                if (!cancelled && status === "OK" && results[0]) {
                  const loc = results[0].geometry.location;
                  setBizCoords({ latitude: loc.lat(), longitude: loc.lng() });
                }
              });
            } catch (geoErr) { /* non-critical */ }
          }
        } catch (e) { /* non-critical */ }
      }

      // Case 2: loc === "new" — geocode the address from the form fields
      if (f.loc === "new" && f.addr && f.city) {
        try {
          const { loadGoogleMaps } = await import('../../utils/googleMaps');
          await loadGoogleMaps();
          const geocoder = new window.google.maps.Geocoder();
          // Parse state from zip field (e.g. "Texas 77002")
          let state = "";
          if (f.zip) {
            const match = f.zip.match(/^(.+?)\s+(\d{5})/);
            if (match) state = match[1];
          }
          const fullAddress = `${f.addr}, ${f.city}, ${state || ''}, USA`;
          geocoder.geocode({ address: fullAddress }, (results, status) => {
            if (!cancelled && status === "OK" && results[0]) {
              const loc = results[0].geometry.location;
              setBizCoords({ latitude: loc.lat(), longitude: loc.lng() });
            }
          });
        } catch (geoErr) { /* non-critical */ }
      }
    };
    resolve();
    return () => { cancelled = true; };
  }, [f.loc, f.latitude, f.longitude, f.addr, f.city, f.zip]);

  const lat = f.latitude || bizCoords?.latitude;
  const lng = f.longitude || bizCoords?.longitude;
  const hasLocation = !!(lat && lng);
  const eventDate = f.date || null;

  const fetchWeather = (signal) => {
    setLoading(true);
    setError(null);
    const dateStr = f.t1 ? `${f.date}T${f.t1}:00` : `${f.date}T00:00:00`;
    getWeatherPreview(lat, lng, dateStr, signal)
      .then(res => {
        if (!signal.aborted) {
          setData(res.data || res);
          setLoading(false);
        }
      })
      .catch(err => {
        if (!signal.aborted) {
          setError("Weather data is temporarily unavailable");
          setLoading(false);
        }
      });
  };

  useEffect(() => {
    if (!hasLocation || !eventDate) return;
    const controller = new AbortController();
    fetchWeather(controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng, f.date]);

  const handleRetry = () => {
    setRetryCount(prev => prev + 1);
    const controller = new AbortController();
    fetchWeather(controller.signal);
  };

  const daysUntilEvent = eventDate
    ? Math.ceil((new Date(eventDate + "T00:00:00") - new Date()) / (1000 * 60 * 60 * 24))
    : null;
  const showHourly = (daysUntilEvent !== null && daysUntilEvent <= 7) || !!(data && data.historical);

  // ─── No Location State ───
  if (!hasLocation) {
    return (
      <div className="ecn-card">
        <div className="ecn-sh">Weather Preview</div>
        <div style={{ textAlign: "center", padding: "32px 16px" }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>📍</div>
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 6, color: "var(--tx)" }}>No venue location set</div>
          <div style={{ fontSize: 12.5, color: "var(--mu)", marginBottom: 18 }}>
            Add a venue in the Setup step to see weather conditions for your event.
          </div>
          <button
            className="ecn-bb"
            onClick={() => goTo(1)}
            style={{ marginBottom: 12 }}
          >
            <I n="chevL" s={13} w={2.5} /> Go to Setup
          </button>
        </div>
        <div className="ecn-foot">
          <button className="ecn-bb" onClick={back}><I n="chevL" s={13} w={2.5} /> Go back</button>
          <button className="ecn-bn" onClick={next}>Next →</button>
        </div>
      </div>
    );
  }

  // ─── Loading State ───
  if (loading && !data) {
    return (
      <div className="ecn-card">
        <div className="ecn-sh">Weather Preview</div>
        <div style={{ textAlign: "center", padding: "32px 16px" }}>
          <div className="ecn-weather-spinner" style={{ width: 36, height: 36, border: "3px solid color-mix(in srgb, #e2e8f0 var(--ktd-tint-line, 100%), var(--ktd-panel, #fff))", borderTopColor: "var(--te)", borderRadius: "50%", animation: "ecn-spin 0.8s linear infinite", margin: "0 auto 14px" }} />
          <div style={{ fontSize: 13, color: "var(--mu)" }}>Loading weather data...</div>
        </div>
        <div className="ecn-foot">
          <button className="ecn-bb" onClick={back}><I n="chevL" s={13} w={2.5} /> Go back</button>
          <button className="ecn-bn" onClick={next}>Next →</button>
        </div>
      </div>
    );
  }

  // ─── Error State ───
  if (error && !data) {
    return (
      <div className="ecn-card">
        <div className="ecn-sh">Weather Preview</div>
        <div style={{ textAlign: "center", padding: "32px 16px" }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>⚠️</div>
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 6, color: "var(--tx)" }}>{error}</div>
          <div style={{ fontSize: 12.5, color: "var(--mu)", marginBottom: 18 }}>
            Weather information is optional — you can continue creating your event.
          </div>
          {retryCount < 3 && (
            <button
              className="ecn-bb"
              onClick={handleRetry}
              style={{ marginBottom: 12 }}
            >
              Retry
            </button>
          )}
        </div>
        <div className="ecn-foot">
          <button className="ecn-bb" onClick={back}><I n="chevL" s={13} w={2.5} /> Go back</button>
          <button className="ecn-bn" onClick={next}>Next →</button>
        </div>
      </div>
    );
  }

  // ─── Success State ───
  const { currentConditions, hourlyForecast, nextDayForecast, dailyForecast, weatherStatus, alerts, safetyDisclaimer, historical } = data || {};
  const statusStyle = STATUS_STYLES[weatherStatus] || STATUS_STYLES.Normal;

  const sortedAlerts = (alerts || [])
    .sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 4) - (SEVERITY_ORDER[b.severity] ?? 4))
    .slice(0, 5);

  return (
    <div className="ecn-card">
      <div className="ecn-sh" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span>Weather Preview</span>
        <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 12, background: statusStyle.bg, color: statusStyle.color }}>
          {statusStyle.label}
        </span>
      </div>

      {/* Current Conditions + Event Time Conditions — 2 column layout */}
      <div style={{ display: "grid", gridTemplateColumns: (currentConditions && ((hourlyForecast && hourlyForecast.length > 0) || historical)) ? "1fr 1fr" : "1fr", gap: 14, marginBottom: 16 }}>
        {/* Current Conditions */}
        {currentConditions && (
          <div style={{ background: "rgba(91,184,193,0.06)", borderRadius: 12, padding: "16px 18px" }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--mu)", textTransform: "uppercase", letterSpacing: ".5px", marginBottom: 10 }}>Current Conditions</div>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ fontSize: 32, fontWeight: 800, color: "var(--tx)" }}>{currentConditions.temperature}°</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "var(--tx)" }}>{currentConditions.description}</div>
                <div style={{ fontSize: 12, color: "var(--mu)", marginTop: 3 }}>
                  Feels like {currentConditions.feelsLike}° · Humidity {currentConditions.humidity}% · Wind {currentConditions.windSpeed} mph {currentConditions.windDirection || ""}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Event Day & Time Conditions — only when we have LIVE hourly data (not historical) */}
        {hourlyForecast && hourlyForecast.length > 0 && !historical && (() => {
          const eventStartHr = f.t1 ? parseInt(f.t1.split(":")[0]) : null;
          const eventEndHr = f.t2 ? parseInt(f.t2.split(":")[0]) : null;
          const isOvernight = eventEndHr !== null && eventStartHr !== null && eventEndHr < eventStartHr;
          // Find hourly data matching the event start time
          const eventHourData = eventStartHr !== null ? hourlyForecast.find(h => {
            const hr = new Date(h.hour).getHours();
            return hr === eventStartHr;
          }) : null;
          // Calculate high/low during event window (handle overnight spans)
          let eventHigh = null, eventLow = null, eventMaxRain = 0;
          if (eventStartHr !== null) {
            const eventHours = hourlyForecast.filter(h => {
              const hr = new Date(h.hour).getHours();
              if (isOvernight) {
                return hr >= eventStartHr || hr <= eventEndHr;
              }
              return eventEndHr !== null ? (hr >= eventStartHr && hr <= eventEndHr) : (hr >= eventStartHr && hr < eventStartHr + 4);
            });
            if (eventHours.length > 0) {
              eventHigh = Math.round(Math.max(...eventHours.map(h => h.temperature)));
              eventLow = Math.round(Math.min(...eventHours.map(h => h.temperature)));
              eventMaxRain = Math.round(Math.max(...eventHours.map(h => h.rainProbability || 0)));
            }
          }
          const fmtTime = (t) => { if (!t) return ""; const [h, m] = t.split(":"); const hr = parseInt(h); return `${hr > 12 ? hr - 12 : hr || 12}:${m} ${hr >= 12 ? "PM" : "AM"}`; };
          if (!eventHourData && !eventHigh) return null;
          return (
            <div style={{ background: "linear-gradient(135deg, rgba(128,90,213,0.08), rgba(128,90,213,0.04))", border: "1.5px solid rgba(128,90,213,.2)", borderRadius: 12, padding: "16px 18px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--mu)", textTransform: "uppercase", letterSpacing: ".5px" }}>Event Day Conditions</div>
                <div style={{ fontSize: 9, fontWeight: 600, color: "var(--te)", background: "rgba(128,90,213,.12)", padding: "2px 6px", borderRadius: 4 }}>
                  {fmtTime(f.t1)}{f.t2 ? ` – ${fmtTime(f.t2)}` : ""}
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <div style={{ fontSize: 32, fontWeight: 800, color: "var(--tx)" }}>{eventHourData ? Math.round(eventHourData.temperature) : eventHigh}°</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "var(--tx)" }}>{eventHourData?.conditions || "Forecast"}</div>
                  <div style={{ fontSize: 12, color: "var(--mu)", marginTop: 3 }}>
                    {eventHigh !== null && eventLow !== null && `High ${eventHigh}° · Low ${eventLow}°`}
                    {eventMaxRain > 0 && ` · Rain ${eventMaxRain}%`}
                    {eventHourData?.windSpeed && ` · Wind ${Math.round(eventHourData.windSpeed)} mph`}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Historical Data — in grid next to Current Conditions when historical is present */}
        {historical && (
          <div style={{ background: "linear-gradient(135deg, rgba(245,166,35,.06), rgba(249,115,22,.04))", border: "1.5px solid rgba(245,166,35,.2)", borderRadius: 12, padding: "14px 18px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <span style={{ fontSize: 14 }}>📊</span>
              <div style={{ fontSize: 11, fontWeight: 700, color: "color-mix(in srgb, #92400e var(--ktd-text-mix, 100%), #fff)" }}>Historical Data</div>
            </div>
            <div style={{ fontSize: 10.5, color: "color-mix(in srgb, #78350f var(--ktd-text-mix, 100%), #fff)", lineHeight: 1.4, marginBottom: 8 }}>
              Based on <strong>{historical.lastYearDate}</strong> (same date last year)
            </div>
            {historical.climateAverages && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                <div style={{ background: "var(--ktd-panel, #fff)", borderRadius: 6, padding: "6px 10px" }}>
                  <div style={{ fontSize: 8, fontWeight: 700, color: "var(--ktd-ink-mute, #9CA3AF)", textTransform: "uppercase" }}>High</div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "#ef4444" }}>{historical.climateAverages.avgHigh}°F</div>
                </div>
                <div style={{ background: "var(--ktd-panel, #fff)", borderRadius: 6, padding: "6px 10px" }}>
                  <div style={{ fontSize: 8, fontWeight: 700, color: "var(--ktd-ink-mute, #9CA3AF)", textTransform: "uppercase" }}>Low</div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "#3b82f6" }}>{historical.climateAverages.avgLow}°F</div>
                </div>
                <div style={{ background: "var(--ktd-panel, #fff)", borderRadius: 6, padding: "6px 10px" }}>
                  <div style={{ fontSize: 8, fontWeight: 700, color: "var(--ktd-ink-mute, #9CA3AF)", textTransform: "uppercase" }}>Rain</div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "color-mix(in srgb, #6366f1 var(--ktd-text-mix, 100%), #fff)" }}>{historical.climateAverages.avgPrecipMm}mm</div>
                </div>
                <div style={{ background: "var(--ktd-panel, #fff)", borderRadius: 6, padding: "6px 10px" }}>
                  <div style={{ fontSize: 8, fontWeight: 700, color: "var(--ktd-ink-mute, #9CA3AF)", textTransform: "uppercase" }}>Wind</div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: "#059669" }}>{historical.climateAverages.avgWindSpeed}mph</div>
                </div>
              </div>
            )}
            <div style={{ fontSize: 9, color: "color-mix(in srgb, #92400e var(--ktd-text-mix, 100%), #fff)", marginTop: 6, fontStyle: "italic" }}>
              Avg of {historical.climateAverages?.yearsAnalyzed || 3} years · Live forecast available within 16 days
            </div>
          </div>
        )}
      </div>

      {/* Forecast */}
      {showHourly && hourlyForecast && hourlyForecast.length > 0 && (() => {
        const eventStartHr = f.t1 ? parseInt(f.t1.split(":")[0]) : null;
        const eventEndHr = f.t2 ? parseInt(f.t2.split(":")[0]) : null;
        const spansNextDay = eventEndHr !== null && eventStartHr !== null && eventEndHr < eventStartHr;

        // Build full-day chart data from all hourly data (include next day for overnight)
        let allHours = [...hourlyForecast];
        if (spansNextDay && nextDayForecast && nextDayForecast.length > 0) {
          allHours = [...allHours, ...nextDayForecast];
        }

        const chartData = allHours.map(h => {
          const dt = new Date(h.hour);
          const hr = dt.getHours();
          const ampm = hr >= 12 ? "PM" : "AM";
          const h12 = hr > 12 ? hr - 12 : hr || 12;
          const dayLabel = allHours.length > 0 && dt.getDate() !== new Date(allHours[0].hour).getDate() ? " +1" : "";
          let isEvent = false;
          if (eventStartHr !== null) {
            if (spansNextDay) {
              // For overnight events: mark from start time to end of current day data,
              // and from start of next day data to end time
              const isSameDay = dt.getDate() === new Date(allHours[0].hour).getDate();
              const isNextDay = !isSameDay;
              isEvent = (isSameDay && hr >= eventStartHr) || (isNextDay && hr <= eventEndHr);
              // If no next day data exists, just highlight from start to end of chart
              if (!nextDayForecast || nextDayForecast.length === 0) {
                isEvent = hr >= eventStartHr;
              }
            } else if (eventEndHr !== null) {
              isEvent = hr >= eventStartHr && hr <= eventEndHr;
            } else {
              isEvent = hr >= eventStartHr && hr < eventStartHr + 4;
            }
          }
          return {
            time: `${h12}${ampm}${dayLabel}`,
            temp: Math.round(h.temperature * 10) / 10,
            rain: h.rainProbability ?? 0,
            wind: h.windSpeed ? Math.round(h.windSpeed) : 0,
            isEvent,
            conditions: h.conditions || "",
          };
        });

        // Custom tooltip
        const ChartTooltip = ({ active, payload }) => {
          if (!active || !payload || !payload.length) return null;
          const d = payload[0].payload;
          return (
            <div style={{ background: "var(--ktd-panel, #fff)", border: "1px solid color-mix(in srgb, #e2e8f0 var(--ktd-tint-line, 100%), var(--ktd-panel, #fff))", borderRadius: 8, padding: "8px 12px", boxShadow: "0 4px 12px rgba(0,0,0,.1)" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "var(--ktd-ink, #111)", marginBottom: 4 }}>{d.time}{d.isEvent ? " 📍" : ""}</div>
              <div style={{ fontSize: 11, color: "var(--ktd-ink-soft, #555)" }}>{d.conditions}</div>
              <div style={{ fontSize: 11, color: "var(--ktd-ink, #111)", marginTop: 4 }}>🌡️ {d.temp}°F · 💧 {d.rain}% · 💨 {d.wind}mph</div>
            </div>
          );
        };

        // Reference area for event window
        const eventStartLabel = chartData.findIndex(d => d.isEvent);
        const eventEndLabel = chartData.length - 1 - [...chartData].reverse().findIndex(d => d.isEvent);

        return (
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--mu)", textTransform: "uppercase", letterSpacing: ".5px" }}>{historical ? "Historical Forecast" : "Full Day Forecast"}</div>
              {eventStartHr !== null && (
                <div style={{ fontSize: 10, fontWeight: 600, color: "var(--te)", background: "rgba(128,90,213,.1)", padding: "2px 8px", borderRadius: 6 }}>
                  Event: {(() => { const [h,m] = f.t1.split(":"); const hr = parseInt(h); return `${hr > 12 ? hr-12 : hr||12}:${m} ${hr>=12?"PM":"AM"}`; })()}{f.t2 ? ` – ${(() => { const [h,m] = f.t2.split(":"); const hr = parseInt(h); return `${hr > 12 ? hr-12 : hr||12}:${m} ${hr>=12?"PM":"AM"}`; })()}` : ""}{spansNextDay ? " (next day)" : ""}
                </div>
              )}
            </div>

            {/* Recharts Temperature + Rain Chart */}
            <div style={{ background: "rgba(0,0,0,.015)", borderRadius: 12, padding: "12px 4px 4px" }}>
              <ResponsiveContainer width="100%" height={180}>
                <ComposedChart data={chartData} margin={{ top: 20, right: 12, left: 0, bottom: 5 }}>
                  <defs>
                    <linearGradient id="tempAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#5bb8c1" stopOpacity={0.2} />
                      <stop offset="100%" stopColor="#5bb8c1" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,.05)" vertical={false} />
                  <XAxis dataKey="time" tick={{ fontSize: 9, fontWeight: 600, fill: "#9CA3AF" }} axisLine={false} tickLine={false} interval={Math.max(0, Math.floor(chartData.length / 8) - 1)} />
                  <YAxis tick={{ fontSize: 9, fill: "#9CA3AF" }} axisLine={false} tickLine={false} width={32} domain={['dataMin - 2', 'dataMax + 2']} unit="°" />
                  <Tooltip content={<ChartTooltip />} />
                  {eventStartLabel >= 0 && eventEndLabel >= 0 && (
                    <ReferenceArea x1={chartData[eventStartLabel].time} x2={chartData[eventEndLabel].time} fill="rgba(128,90,213,.12)" stroke="rgba(128,90,213,.45)" strokeDasharray="4 2" />
                  )}
                  <Area type="monotone" dataKey="temp" stroke="#5bb8c1" strokeWidth={2.5} fill="url(#tempAreaGrad)" dot={{ r: 3, fill: "#fff", stroke: "#5bb8c1", strokeWidth: 2 }} activeDot={{ r: 5, fill: "#5bb8c1" }} name="Temperature" />
                  <Bar dataKey="rain" fill="rgba(59,130,246,.3)" radius={[2, 2, 0, 0]} barSize={12} name="Rain %" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* Legend */}
            <div style={{ display: "flex", gap: 16, marginTop: 8, padding: "0 4px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <div style={{ width: 12, height: 3, background: "#5bb8c1", borderRadius: 2 }} />
                <span style={{ fontSize: 10, color: "var(--mu)", fontWeight: 600 }}>Temperature °F</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <div style={{ width: 8, height: 8, background: "rgba(59,130,246,.3)", borderRadius: 2 }} />
                <span style={{ fontSize: 10, color: "var(--mu)", fontWeight: 600 }}>Rain %</span>
              </div>
              {eventStartHr !== null && (
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <div style={{ width: 12, height: 8, background: "rgba(128,90,213,.15)", border: "1px dashed rgba(128,90,213,.5)", borderRadius: 2 }} />
                  <span style={{ fontSize: 10, color: "var(--mu)", fontWeight: 600 }}>Event window</span>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {!showHourly && dailyForecast && dailyForecast.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--mu)", textTransform: "uppercase", letterSpacing: ".5px", marginBottom: 10 }}>Daily Forecast</div>
          {dailyForecast.slice(0, 7).map((d, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: i < Math.min(dailyForecast.length, 7) - 1 ? "1px solid var(--ktd-line, rgba(0,0,0,.04))" : "none" }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--tx)" }}>
                {d.date ? new Date(d.date + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : `Day ${i + 1}`}
              </div>
              <div style={{ fontSize: 12, color: "var(--mu)" }}>{d.conditions}</div>
              <div style={{ fontSize: 12.5, fontWeight: 700 }}>{d.high}° / {d.low}°</div>
            </div>
          ))}
          <div style={{ fontSize: 12, color: "var(--te)", fontWeight: 600, marginTop: 10, fontStyle: "italic" }}>
            Detailed forecast available within 7 days of the event
          </div>
        </div>
      )}

      {/* Alerts */}
      {sortedAlerts.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--mu)", textTransform: "uppercase", letterSpacing: ".5px", marginBottom: 10 }}>Weather Alerts</div>
          {sortedAlerts.map((alert, i) => {
            const sevColor = alert.severity === "Extreme" ? "#ef4444" : alert.severity === "Severe" ? "#f97316" : alert.severity === "Moderate" ? "#f59e0b" : "#3b82f6";
            return (
              <div key={i} style={{ background: sevColor + "0a", border: `1px solid ${sevColor}22`, borderRadius: 8, padding: "10px 14px", marginBottom: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 6, background: sevColor + "18", color: sevColor }}>{alert.severity}</span>
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--tx)" }}>{alert.headline}</span>
                </div>
                {alert.description && (
                  <div style={{ fontSize: 11.5, color: "var(--mu)", lineHeight: 1.4 }}>{alert.description.slice(0, 150)}{alert.description.length > 150 ? "..." : ""}</div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Safety Disclaimer */}
      {safetyDisclaimer && (
        <div style={{ fontSize: 11, color: "var(--mu)", background: "rgba(0,0,0,.02)", borderRadius: 8, padding: "10px 14px", marginBottom: 16, lineHeight: 1.5 }}>
          {safetyDisclaimer}
        </div>
      )}

      <div className="ecn-foot">
        <button className="ecn-bb" onClick={back}><I n="chevL" s={13} w={2.5} /> Go back</button>
        <button className="ecn-bn" onClick={next}>Next →</button>
      </div>
    </div>
  );
}

// ─── KPIs + ALERTS ────────────────────────────────────────────────────────────
function P_KPIs({ f, u, next, back, steps, stepNum }) {
  const [kpis, setK] = useState(f.kpis || []);
  const [chs, setCh] = useState(f.channels || CHS.reduce((a, c) => ({ ...a, [c.id]: c.on }), {}));
  const [cps, setCp] = useState(f.checkpoints || [90, 30, 14, 7]);
  const [tab, setTab] = useState("kpis");
  const sy = k => { setK(k); u("kpis", k); };
  const addK = () => sy([...kpis, { id: uid(), label: "", type: "number", target: "", cur: "", unit: "", alert: 70 }]);
  const delK = i => sy(kpis.filter((_, j) => j !== i));
  const updK = (i, k, v) => sy(kpis.map((ki, j) => j === i ? { ...ki, [k]: v } : ki));
  const togC = id => { const n = { ...chs, [id]: !chs[id] }; setCh(n); u("channels", n); };
  const togP = d => { const n = cps.includes(d) ? cps.filter(x => x !== d) : [...cps, d]; setCp(n); u("checkpoints", n); };
  const PR = [
    { l: "Ticket Sales", t: "number", u2: "tickets", g: "500" },
    { l: "Revenue", t: "currency", u2: "$", g: "10000" },
    { l: "Attendance", t: "number", u2: "attendees", g: "500" },
    { l: "Social Reach", t: "number", u2: "impressions", g: "50000" },
    { l: "Sponsorship $", t: "currency", u2: "$", g: "5000" },
  ];

  return (
    <div className="ecn-page">
      <button className="ecn-bb" style={{ marginBottom: 20 }} onClick={back}><I n="chevL" s={13} w={2.5} /> Go back</button>

      <div className="ecn-st">
        {[["kpis", "KPI Goals"], ["notifs", "Notifications"]].map(([id, lb]) => (
          <button key={id} className={`ecn-stb ${tab === id ? "on" : "off"}`} onClick={() => setTab(id)}>{lb}</button>
        ))}
      </div>

      {tab === "kpis" && <>
        <div style={{ marginBottom: 15 }}>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: "var(--mu)", letterSpacing: ".7px", textTransform: "uppercase", marginBottom: 9 }}>Quick-add presets</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
            {PR.map(p => <button key={p.l} className="ecn-pp" onClick={() => sy([...kpis, { id: uid(), label: p.l, type: p.t, target: p.g, cur: "0", unit: p.u2, alert: 70 }])}>+ {p.l}</button>)}
          </div>
        </div>
        {kpis.length === 0
          ? <div className="ecn-ek"><div style={{ fontSize: 32, marginBottom: 7 }}>{"\uD83D\uDCCA"}</div><div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>No KPI goals yet</div><div style={{ fontSize: 12.5, color: "var(--mu)" }}>Use a preset or add a custom KPI below</div></div>
          : kpis.map((k, i) => (
            <div key={k.id} className="ecn-kc">
              <button className="ecn-kd" onClick={() => delK(i)}>{"\u2715"}</button>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}><span className="ecn-kn">#{i + 1}</span><span style={{ fontSize: 12, fontWeight: 700, color: "var(--mu)" }}>KPI Goal</span></div>
              <div className="ecn-fr" style={{ marginBottom: 12 }}>
                <div className="ecn-fg" style={{ marginBottom: 0 }}><label className="ecn-fl">KPI Name *</label><input className="ecn-fi" placeholder="e.g. Ticket Sales" value={k.label} onChange={e => updK(i, "label", e.target.value)} /></div>
                <div className="ecn-fg" style={{ marginBottom: 0 }}><label className="ecn-fl">Metric Type</label><div className="ecn-sw"><select className="ecn-fs" value={k.type} onChange={e => updK(i, "type", e.target.value)}>{KT.map(t => <option key={t.v} value={t.v}>{t.l}</option>)}</select></div></div>
              </div>
              <div className="ecn-fr3" style={{ marginBottom: 12 }}>
                <div className="ecn-fg" style={{ marginBottom: 0 }}><label className="ecn-fl">Target *</label><input className="ecn-fi" type="number" placeholder="1000" value={k.target} onChange={e => updK(i, "target", e.target.value)} /></div>
                <div className="ecn-fg" style={{ marginBottom: 0 }}><label className="ecn-fl">Starting Value</label><input className="ecn-fi" type="number" placeholder="0" value={k.cur} onChange={e => updK(i, "cur", e.target.value)} /></div>
                <div className="ecn-fg" style={{ marginBottom: 0 }}><label className="ecn-fl">Unit</label><input className="ecn-fi" placeholder="tickets, $" value={k.unit} onChange={e => updK(i, "unit", e.target.value)} /></div>
              </div>
              <label className="ecn-fl" style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}><span>Alert Threshold</span><span className="ecn-bdg ecn-bo2">{k.alert}% of target</span></label>
              <input type="range" className="ecn-ri" min={20} max={95} value={k.alert} style={{ "--p": k.alert + "%" }} onChange={e => updK(i, "alert", Number(e.target.value))} />
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: "var(--mu)", marginTop: 5 }}><span>20% lenient</span><span>Alert fires below {k.alert}%</span><span>95% strict</span></div>
            </div>
          ))
        }
        <button className="ecn-kadd" onClick={addK} style={{ marginTop: 11 }}><I n="plus" s={15} c="var(--ted)" w={2} /> Add KPI Goal</button>
      </>}

      {tab === "notifs" && <>
        <div className="ecn-card" style={{ marginBottom: 15 }}>
          <div className="ecn-cs"><I n="clk" s={13} c="var(--mu)" w={2} /> Operational Checkpoints</div>
          <div style={{ fontSize: 12.5, color: "var(--mu)", marginBottom: 12 }}>Alerts dispatch at each selected day-before-event checkpoint when KPIs fall below threshold.</div>
          <div className="ecn-cpg">{[90, 60, 30, 21, 14, 7, 3, 1].map(d => <button key={d} className={`ecn-cpb ${cps.includes(d) ? "on" : "off"}`} onClick={() => togP(d)}>{d} day{d !== 1 ? "s" : ""}</button>)}</div>
          {cps.length > 0 && <div style={{ marginTop: 11, fontSize: 11.5, color: "var(--mu)", background: "rgba(245,166,35,.07)", padding: "8px 12px", borderRadius: 8 }}><strong>Active:</strong> {[...cps].sort((a, b) => b - a).join(", ")} days before</div>}
        </div>
        <div className="ecn-card" style={{ marginBottom: 15 }}>
          <div className="ecn-cs"><I n="bell" s={13} c="var(--mu)" w={2} /> Notification Channels</div>
          {CHS.map(ch => (
            <div key={ch.id} className={`ecn-chr${chs[ch.id] ? " on" : ""}`}>
              <div className="ecn-chl"><I n={ch.ic} s={19} c={chs[ch.id] ? "var(--te)" : "var(--mu)"} w={1.6} /><div><div className="ecn-chn">{ch.n}</div><div className="ecn-chd">{ch.d}</div></div></div>
              <button className={`ecn-tog ${chs[ch.id] ? "on" : "off"}`} onClick={() => togC(ch.id)}><div className="ecn-tok" /></button>
            </div>
          ))}
        </div>
        <div className="ecn-card">
          <div className="ecn-cs"><I n="bar" s={13} c="var(--mu)" w={2} /> Escalation Levels</div>
          {[["Info", "#3b82f6", "On track", "\u2265 80%"], ["Watch", "#f59e0b", "Approaching threshold", "65\u201379%"], ["Warning", "#f97316", "Below threshold", "50\u201364%"], ["Critical", "#ef4444", "Critically behind", "< 50%"]].map(([l, c, d, t], i, a) => (
            <div key={l} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 0", borderBottom: i < a.length - 1 ? "1px solid var(--ktd-line, rgba(0,0,0,.04))" : "none" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                <div style={{ width: 7, height: 7, borderRadius: "50%", background: c, flexShrink: 0 }} />
                <div><div style={{ fontSize: 13, fontWeight: 700, color: "var(--tx)" }}>{l}</div><div style={{ fontSize: 11.5, color: "var(--mu)", marginTop: 2 }}>{d}</div></div>
              </div>
              <span className="ecn-bdg" style={{ background: c + "18", color: c }}>{t}</span>
            </div>
          ))}
        </div>
      </>}

      <div className="ecn-foot">
        <button className="ecn-bb" onClick={back}><I n="chevL" s={13} w={2.5} /> Go back</button>
        <div className="ecn-fr2"><button className="ecn-bsk" onClick={next}>Skip</button><button className="ecn-bn" onClick={next}>Next →</button></div>
      </div>
    </div>
  );
}

// ─── REVIEW MEMBERS (read-only) ───────────────────────────────────────────────
function ReviewMembersList({ eventId }) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!eventId) return;
    const token = localStorage.getItem("idToken");
    const baseUrl = require("../../config.json").backendUrl;
    fetch(`${baseUrl}events/${eventId}/members`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => res.json())
      .then(data => {
        const list = Array.isArray(data) ? data : data?.members || [];
        setMembers(list);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [eventId]);

  if (loading) return <div className="ecn-rv-r"><span className="ecn-rv-l">Loading...</span></div>;
  if (members.length === 0) return <div className="ecn-rv-r"><span className="ecn-rv-l">Members</span><span className="ecn-rv-v">None added yet</span></div>;

  return (
    <>
      <div className="ecn-rv-r"><span className="ecn-rv-l">Total</span><span className="ecn-rv-v">{members.length} member{members.length !== 1 ? 's' : ''}</span></div>
      {members.slice(0, 10).map((m, i) => (
        <div key={m.email || i} className="ecn-rv-r">
          <span className="ecn-rv-l" style={{ fontSize: 12 }}>{m.email}</span>
          <span className="ecn-rv-v" style={{ fontSize: 12 }}>{m.memberName || '—'}</span>
        </div>
      ))}
      {members.length > 10 && (
        <div className="ecn-rv-r"><span className="ecn-rv-l" style={{ fontSize: 11, color: 'var(--ktd-ink-mute, #9CA3AF)' }}>+{members.length - 10} more</span></div>
      )}
    </>
  );
}

// ─── REVIEW ───────────────────────────────────────────────────────────────────
function P_Review({ f, goTo, submit, back, steps, isShows, selectedBusinessId, allBusinesses, eventId }) {
  const fd = d => d ? new Date(d + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "long", day: "numeric", year: "numeric" }) : "\u2014";
  const ft = t => { if (!t) return "\u2014"; const [h, m] = t.split(":"); const hr = parseInt(h); return `${hr > 12 ? hr - 12 : hr || 12}:${m} ${hr >= 12 ? "PM" : "AM"}`; };
  const CHN = CHS.reduce((a, c) => ({ ...a, [c.id]: c.n }), {});
  const bizName = allBusinesses?.find(b => b.linkedBusinessId === selectedBusinessId)?.name || selectedBusinessId || "—";

  return (
    <div className="ecn-page">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <button className="ecn-bb" onClick={back}><I n="chevL" s={13} w={2.5} /> Go back</button>
        <button className="ecn-bb" onClick={() => submit("launch")} style={{ background: "linear-gradient(130deg,var(--or) 0%,#f97316 100%)", borderColor: "transparent", color: "#fff" }}>{"\uD83D\uDE80"} Launch</button>
      </div>

      <div className="ecn-rv-s">
        <div className="ecn-rv-h"><div className="ecn-rv-t"><I n="cal" s={13} c="var(--tx)" w={2} /> {isShows ? "Show" : "Event"} Details</div><button className="ecn-rv-e" onClick={() => goTo(1)}>Edit</button></div>
        <div className="ecn-rv-r"><span className="ecn-rv-l">Business</span><span className="ecn-rv-v" style={{ color: '#0099bb', fontWeight: 800 }}>{bizName}</span></div>
        {[{ l: "Name", v: f.name || "\u2014" }, { l: "Category", v: f.cat || "\u2014" }, { l: "Venue", v: f.venue || "\u2014" }, { l: "Capacity", v: f.cap ? Number(f.cap).toLocaleString() : "\u2014" }, { l: "Visibility", v: ({ public: "Public", business: "Business", private: "Private" })[f.visibility] || "Public" }, ...(!isShows ? [{ l: "Date", v: fd(f.date) }, { l: "Time", v: `${ft(f.t1)} \u2013 ${ft(f.t2)}` }] : [])].map(r => (
          <div key={r.l} className="ecn-rv-r"><span className="ecn-rv-l">{r.l}</span><span className="ecn-rv-v">{r.v}</span></div>
        ))}
      </div>

      {isShows && f.showDates?.length > 0 && (
        <div className="ecn-rv-s">
          <div className="ecn-rv-h"><div className="ecn-rv-t"><I n="film" s={13} c="var(--tx)" w={2} /> Show Dates ({f.showDates.length})</div><button className="ecn-rv-e" onClick={() => goTo(2)}>Edit</button></div>
          {f.showDates.map((d, i) => (
            <div key={d.id} className="ecn-rv-r">
              <span className="ecn-rv-l">{d.label || `Date ${i + 1}`}</span>
              <span className="ecn-rv-v">{fd(d.date)}{d.t1 ? ` \u00B7 ${ft(d.t1)}` : ""}{d.venue ? ` \u00B7 ${d.venue}` : ""}</span>
            </div>
          ))}
        </div>
      )}

      <div className="ecn-rv-s">
        <div className="ecn-rv-h"><div className="ecn-rv-t"><I n="tkt" s={13} c="var(--tx)" w={2} /> Ticketing</div><button className="ecn-rv-e" onClick={() => goTo(isShows ? 4 : 3)}>Edit</button></div>
        <div className="ecn-rv-r"><span className="ecn-rv-l">Type</span><span className="ecn-rv-v">{{ tabs: "Tickets with Tabs", ext: "External Link", none: "No Tickets", "": "\u2014" }[f.tickType] || "\u2014"}</span></div>
        {f.tickType === "tabs" && f.tickets?.map((t, i) => (
          <div key={t.id} className="ecn-rv-r"><span className="ecn-rv-l">{t.type || `Ticket ${i + 1}`}{isShows && t.showDateId && t.showDateId !== "all" ? ` \u2014 ${f.showDates?.find(d => d.id === t.showDateId)?.label || fd(f.showDates?.find(d => d.id === t.showDateId)?.date)}` : isShows ? " \u2014 All Dates" : ""}</span><span className="ecn-rv-v">${t.price || "0.00"} &middot; {t.qty || "\u2014"} available</span></div>
        ))}
        {f.tickType === "ext" && (
          <>
            <div className="ecn-rv-r"><span className="ecn-rv-l">Link name</span><span className="ecn-rv-v">{f.extName || "External Links"}</span></div>
            <div className="ecn-rv-r"><span className="ecn-rv-l">URL</span><span className="ecn-rv-v" title={f.extUrl}>{f.extUrl || "\u2014"}</span></div>
          </>
        )}
        {f.tickType === "none" && (
          <div className="ecn-rv-r"><span className="ecn-rv-l">Entry label</span><span className="ecn-rv-v">{f.freeName || "Free Entry"}</span></div>
        )}
      </div>

      {f.kpis?.length > 0 && (
        <div className="ecn-rv-s">
          <div className="ecn-rv-h"><div className="ecn-rv-t"><I n="bar" s={13} c="var(--tx)" w={2} /> KPI Goals ({f.kpis.length})</div><button className="ecn-rv-e" onClick={() => goTo(isShows ? 5 : 4)}>Edit</button></div>
          <div style={{ display: "flex", flexWrap: "wrap", paddingTop: 3 }}>
            {f.kpis.map(k => <span key={k.id} className="ecn-kpill"><I n="bar" s={9} c="var(--or)" w={2} /> {k.label} — {k.type === "currency" ? "$" : ""}{k.target} {k.type !== "currency" ? k.unit : ""}</span>)}
          </div>
        </div>
      )}

      <div className="ecn-rv-s">
        <div className="ecn-rv-h"><div className="ecn-rv-t"><I n="bell" s={13} c="var(--tx)" w={2} /> Notifications</div><button className="ecn-rv-e" onClick={() => goTo(isShows ? 5 : 4)}>Edit</button></div>
        <div className="ecn-rv-r"><span className="ecn-rv-l">Checkpoints</span><span className="ecn-rv-v">{f.checkpoints?.length > 0 ? [...f.checkpoints].sort((a, b) => b - a).join(", ") + " days" : "None"}</span></div>
        <div className="ecn-rv-r"><span className="ecn-rv-l">Channels</span><span className="ecn-rv-v">{f.channels ? Object.entries(f.channels).filter(([, v]) => v).map(([k]) => CHN[k]).join(", ") || "None" : "Default"}</span></div>
      </div>

      {f.visibility === 'private' && (
        <div className="ecn-rv-s">
          <div className="ecn-rv-h"><div className="ecn-rv-t"><I n="users" s={13} c="var(--tx)" w={2} /> Private Members</div><button className="ecn-rv-e" onClick={() => goTo(isShows ? 3 : 2)}>Edit</button></div>
          {eventId ? (
            // eslint-disable-next-line react/jsx-no-undef
            <ReviewMembersList eventId={eventId} />
          ) : (
            <div className="ecn-rv-r"><span className="ecn-rv-l">Status</span><span className="ecn-rv-v">Save event first to manage members</span></div>
          )}
        </div>
      )}

      <div className="ecn-ok-box">
        <div style={{ fontSize: 12.5, fontWeight: 800, color: "var(--ted)", marginBottom: 5, display: "flex", alignItems: "center", gap: 7 }}><I n="chk" s={13} c="var(--ted)" w={2.5} /> Ready to launch</div>
        <div style={{ fontSize: 13, color: "var(--tx)", lineHeight: 1.7 }}><strong>{f.name || "Your event"}</strong> will publish with <strong>{f.kpis?.length || 0} KPI goals</strong> and <strong>{f.checkpoints?.length || 0} checkpoints</strong>{isShows ? ` across ${f.showDates?.length || 0} show dates` : ""}.
        </div>
      </div>

      <div className="ecn-foot">
        <button className="ecn-bb" onClick={back}><I n="chevL" s={13} w={2.5} /> Go back</button>
        <div className="ecn-fr2">
          <button className="ecn-bsk" onClick={() => submit("draft")}>Save as Draft</button>
          <button className="ecn-bla" onClick={() => submit("launch")}>{"\uD83D\uDE80"} Launch</button>
        </div>
      </div>
    </div>
  );
}

// ─── SUCCESS ──────────────────────────────────────────────────────────────────
function Done({ f, reset, isShows }) {
  const fd = d => d ? new Date(d + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }) : "\u2014";
  return (
    <div className="ecn-succ">
      <div className="ecn-si">{"\uD83C\uDF89"}</div>
      <div className="ecn-sh">{isShows ? "Show Launched!" : "Event Launched!"}</div>
      <div className="ecn-ss2"><strong>{f.name}</strong> is now live. KPI tracking is active and your team will receive automated alerts at each checkpoint.</div>
      <div style={{ display: "flex", gap: 11, flexWrap: "wrap", justifyContent: "center" }}>
        <button className="ecn-bla" onClick={reset} style={{ padding: "12px 28px", fontSize: 14 }}>+ Create Another</button>
        <button className="ecn-bb" style={{ padding: "12px 22px", fontSize: 13.5 }} onClick={() => window.location.href = "/admin/my-events"}>View Dashboard</button>
      </div>
      {isShows && f.showDates?.length > 0 && (
        <div style={{ marginTop: 26, background: "var(--ktd-panel, rgba(255,255,255,.85))", borderRadius: 15, padding: "18px 22px", boxShadow: "0 4px 20px rgba(0,0,0,.07)", textAlign: "left", maxWidth: 460, width: "100%" }}>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: "var(--mu)", letterSpacing: ".7px", textTransform: "uppercase", marginBottom: 11 }}>Show Dates ({f.showDates.length})</div>
          {f.showDates.map((d, i) => (
            <div key={d.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: "1px solid var(--ktd-line, rgba(0,0,0,.05))", fontSize: 13 }}>
              <div><span style={{ fontWeight: 700 }}>{d.label || `Date ${i + 1}`}</span><span style={{ color: "var(--mu)", marginLeft: 8 }}>{fd(d.date)}</span></div>
              <span className="ecn-bdg ecn-bt2">{d.venue || "\u2014"}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── HELPERS ──────────────────────────────────────────────────────────────────
const parseJwt = (token) => {
  if (!token || typeof token !== 'string' || token.split('.').length !== 3) return null;
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64).split("").map(c => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join("")
    );
    return JSON.parse(jsonPayload)["custom:user_id"];
  } catch (error) {
    console.error('Error parsing JWT token:', error);
    return null;
  }
};

// ─── INITIAL STATE ────────────────────────────────────────────────────────────
const INIT = {
  adType: "", name: "", cat: "Athletics", date: "", t1: "", t2: "",
  cap: "", desc: "", venue: "", loc: "biz", addr: "", city: "", zip: "",
  latitude: null, longitude: null,
  media: "", mediaFile: null, tickType: "", extUrl: "", tickets: [],
  kpis: [], checkpoints: [90, 30, 14, 7], channels: null, showDates: [],
  visibility: "public",
  testMode: false,
  eventCode: "",
};

// Factory function to create a fresh initial state (prevents shared references)
const getInitState = () => ({
  ...INIT,
  tickets: [],
  kpis: [],
  checkpoints: [90, 30, 14, 7],
  showDates: [],
  extName: "",
  freeName: "",
});

// ─── MAIN COMPONENT ──────────────────────────────────────────────────────────
const PLAN_LIMITS = { 1: 3, 2: 10, 3: 25, 4: Infinity }; // Basic: 3, Plus: 10, Premium: 25, Organization: Unlimited

const EventCreateNew = ({ editMode = false, editData = null, eventId = null, prefetchedOrg = null }) => {
  const [step, setStep] = useState(editMode ? 1 : 1);
  const [form, setForm] = useState(editData || getInitState());
  const [done, setDone] = useState(false);
  const [, setSubmitting] = useState(false);
  const [maxAdSpaces, setMaxAdSpaces] = useState(3);
  const [existingEventsCount, setExistingEventsCount] = useState(0);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [allBusinesses, setAllBusinesses] = useState([]);
  const [isUrbanHTXOrg, setIsUrbanHTXOrg] = useState(false);
  const [selectedBusinessId, setSelectedBusinessId] = useState(
    // In edit mode, prefer the event's own businessId over sessionStorage
    (editMode && editData?.businessId) || sessionStorage.getItem("selectedBusinessId") || null
  );
  const navigate = useNavigate();
  const location = useLocation();

  // Pre-fill form from AI draft data passed via router state
  useEffect(() => {
    const draft = location.state?.draft;
    if (draft && !editMode) {
      // Convert 24h time to form's expected format (HH:MM)
      let startTime = draft.time || "";
      let endTime = draft.endTime || "";
      // If no end time, estimate 3 hours after start
      if (!endTime && startTime) {
        const [h, m] = startTime.split(":");
        const endHour = (parseInt(h) + 3) % 24;
        endTime = `${String(endHour).padStart(2, "0")}:${m || "00"}`;
      }
      // If no start time at all, default to full day (9 AM - 7 PM)
      if (!startTime) {
        startTime = "09:00";
        endTime = "19:00";
      }
      setForm(prev => ({
        ...prev,
        adType: "event",
        name: draft.title || "",
        cat: draft.category || prev.cat,
        date: draft.date ? draft.date.split("T")[0] : "",
        t1: startTime,
        t2: endTime,
        desc: draft.description || "",
        venue: draft.venue || "",
        loc: (draft.address || draft.city) ? "new" : "biz",
        addr: draft.address || "",
        city: draft.city || "",
        zip: draft.state ? `${draft.state}${draft.zip ? " " + draft.zip : ""}` : "",
        media: draft.imageUrl || "",
        extUrl: draft.eventUrl || "",
        tickType: draft.eventUrl ? "ext" : "",
      }));
    }
  }, [location.state, editMode]);

  // Fetch subscription level and existing events count on mount
  useEffect(() => {
    const fetchPlanData = async () => {
      try {
        const token = localStorage.getItem("idToken");
        const userId = parseJwt(token);
        if (!userId) return;

        // Run subscription, events count, and org fetches in parallel
        const subsPromise = Promise.all([
          getSystemSubscriptions(),
          getCustomerSubscription({ userId }),
        ]).catch(e => { console.error("Subscription fetch error:", e); return null; });

        const eventsPromise = getEventsByUserId(userId).catch(e => { console.error("Events count fetch error:", e); return null; });

        // Use prefetched org data if available (passed from EventEditNew), otherwise fetch
        const orgPromise = prefetchedOrg
          ? Promise.resolve(prefetchedOrg)
          : (async () => {
              const orgRes = await getMyOrganizations();
              const orgs = orgRes?.data?.organizations || orgRes?.data || [];
              if (orgs.length === 0) return null;
              const orgId = orgs[0].organizationId || orgs[0].id || orgs[0]._id;
              const bizRes = await getOrganizationBusinesses(orgId).catch(() => null);
              const businesses = bizRes?.data?.businesses || bizRes?.data || [];
              return { orgs, businesses, orgId };
            })().catch(e => { console.error("Organization fetch error:", e); return null; });

        // Await all in parallel
        const [subsResult, eventsRes, orgData] = await Promise.all([subsPromise, eventsPromise, orgPromise]);

        // Process subscription
        let subscriptionLevel = 1;
        if (subsResult) {
          const [systemSubsRes, customerSubRes] = subsResult;
          if (customerSubRes?.data?.hasSubscription && customerSubRes?.data?.priceId) {
            const subItem = systemSubsRes?.data?.find(el => el.priceId === customerSubRes.data.priceId);
            if (subItem) subscriptionLevel = subItem.level;
          }
        }
        // Organization-tier businesses get unlimited event creation
        if (orgData && orgData.orgs?.length > 0) {
          subscriptionLevel = 4;
        }
        setMaxAdSpaces(PLAN_LIMITS[subscriptionLevel] || 3);

        // Process events count
        if (eventsRes) {
          setExistingEventsCount(eventsRes.data?.length || 0);
        }

        // Process org/business data
        if (orgData && orgData.orgs?.length > 0) {
          const orgs = orgData.orgs;
          const businesses = orgData.businesses || [];
          const orgName = orgs[0].name || 'Organization';
          const orgRole = orgs[0].role || 'member';
          // Check if user belongs to UrbanHTX org
          const isUrbanHTX = orgs.some(o => {
            const name = (o.name || '').replace(/\s+/g, '').toLowerCase();
            return name === 'urbanhtx' || o.platformOwned === true;
          });
          setIsUrbanHTXOrg(isUrbanHTX);
          const allBiz = [];
          if (orgRole === 'owner') {
            // The owner's primary context MUST be keyed by userId (the partition
            // events are stored under, and what the backend expects for the owner's
            // own data). We still fetch the business record for its businessCode
            // (used in the event-code preview), but we must NOT use its _id as the
            // context key — doing so strands the owner's events under a different
            // partition.
            let ownerBizCode = '';
            try {
              const ownerBizRes = await getBusiness(userId);
              const ownerBiz = ownerBizRes?.data || ownerBizRes;
              if (ownerBiz?.businessCode) ownerBizCode = ownerBiz.businessCode;
            } catch (e) { /* businessCode is best-effort */ }
            allBiz.push({ linkedBusinessId: userId, userId: userId, name: orgName, isPayer: true, businessCode: ownerBizCode });
          }
          allBiz.push(...businesses.filter(b => b.linkedBusinessId !== userId));
          setAllBusinesses(allBiz);

          // selectedBusinessId is USER-OWNED session state — this load effect must
          // only READ it, never write it. We reflect the saved (or default) value
          // in local state for the business selector, but persisting is reserved
          // for explicit user actions (the onBusinessChange handler / switcher).
          const eventBizId = editMode && editData?.businessId ? editData.businessId : null;
          const savedBiz = eventBizId || sessionStorage.getItem("selectedBusinessId");
          if (savedBiz && allBiz.some(b => b.linkedBusinessId === savedBiz)) {
            setSelectedBusinessId(savedBiz);
          } else if (allBiz.length > 0) {
            setSelectedBusinessId(allBiz[0].linkedBusinessId);
          }
        }
      } catch (e) { console.error("Plan data fetch error:", e); }
    };
    fetchPlanData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isShows = form.adType === "shows";
  const baseSteps = isShows ? SS : SE;
  // Dynamically insert "Members" step after Setup when visibility is private
  const steps = form.visibility === 'private'
    ? [baseSteps[0], { n: 2, l: "Members" }, ...baseSteps.slice(1).map(s => ({ ...s, n: s.n + 1 }))]
    : baseSteps;
  const u = (k, v) => setForm(f => ({ ...f, [k]: v }));

  // Hash slugs for help context — maps step number to a URL hash fragment
  const stepHashMap = isShows
    ? { 1: "setup", 2: "show-dates", 3: "media", 4: "ticketing", 5: "weather", 6: "kpis-alerts", 7: "review" }
    : { 1: "setup", 2: "media", 3: "ticketing", 4: "weather", 5: "kpis-alerts", 6: "review" };

  // Update URL hash and notify help SDK when step changes
  const updateHelpHash = (stepNum) => {
    const hash = stepHashMap[stepNum] || "setup";
    // Buffer + forward to the help SDK. setHelpRoute survives the SDK not being
    // loaded yet (cold/incognito loads) — the route is replayed on boot.
    setHelpRoute(window.location.pathname + `#${hash}`);
  };

  const next = () => setStep(s => s + 1);
  const back = () => setStep(s => s > 1 ? s - 1 : s);
  const goTo = n => setStep(n);
  const reset = () => {
    // Revoke any blob URL to prevent memory leaks
    if (form.media && form.media.startsWith("blob:")) {
      URL.revokeObjectURL(form.media);
    }
    setForm(getInitState());
    setStep(1);
    setDone(false);
  };

  // Track whether step change came from popstate (browser back/forward)
  const isPopStateRef = useRef(false);
  const prevStepRef = useRef(step);
  const stepsNavRef = useRef(null);

  // Push history state whenever step changes (but not from popstate)
  useEffect(() => {
    if (step !== prevStepRef.current) {
      if (!isPopStateRef.current) {
        const hash = stepHashMap[step] || 'setup';
        window.history.pushState({ step }, "", `#${hash}`);
      }
      updateHelpHash(step);
      prevStepRef.current = step;
      isPopStateRef.current = false;
    }
    // Auto-scroll step nav to show active tab
    if (stepsNavRef.current) {
      const activeBtn = stepsNavRef.current.querySelector(`[data-step="${step}"]`);
      if (activeBtn) {
        activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // Handle browser back/forward button
  useEffect(() => {
    const handlePopState = (e) => {
      isPopStateRef.current = true;
      if (e.state?.step) {
        setStep(e.state.step);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Set initial hash on mount
  useEffect(() => {
    window.history.replaceState({ step }, "", `#${stepHashMap[step] || 'setup'}`);
    updateHelpHash(step); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Delete event handler
  const handleDeleteEvent = async () => {
    if (!eventId) return;
    setDeleting(true);
    try {
      const token = localStorage.getItem("idToken");
      const userId = parseJwt(token);
      await deleteEvent({ userId, _id: eventId });
      toast.success("Event deleted successfully");
      navigate("/admin/my-events");
    } catch (error) {
      console.error("Delete event error:", error);
      toast.error("Failed to delete event. Please try again.");
    } finally {
      setDeleting(false);
      setShowDeleteModal(false);
    }
  };

  // Submit event to backend
  const handleSubmit = async (mode = "launch") => {
    setSubmitting(true);
    try {
      const token = localStorage.getItem("idToken");
      const userId = parseJwt(token);

      // Parse state and zipCode from the combined "State ZIP" field (e.g. "Texas 77002")
      let parsedState = "";
      let parsedZip = form.zip || "";
      if (form.zip) {
        const zipMatch = form.zip.match(/^(.+?)\s+(\d{5}(-\d{4})?)$/);
        if (zipMatch) {
          parsedState = zipMatch[1].trim();
          parsedZip = zipMatch[2].trim();
        }
      }

      // Build event payload matching existing API contract
      const startMoment = form.adType === "shows" && form.showDates?.[0]
        ? moment(form.showDates[0].date + "T" + (form.showDates[0].t1 || "00:00"))
        : moment(form.date + "T" + (form.t1 || "00:00"));
      
      let endMoment = form.adType === "shows" && form.showDates?.[0]
        ? moment(form.showDates[0].date + "T" + (form.showDates[0].t2 || "23:59"))
        : moment(form.date + "T" + (form.t2 || "23:59"));
      
      // If end time is before start time, the event ends the next day (e.g. 6 PM - 2 AM)
      if (endMoment.isBefore(startMoment)) {
        endMoment = endMoment.add(1, 'day');
      }

      const payload = {
        name: form.name,
        description: form.desc || "",
        startDate: startMoment.toString(),
        endDate: endMoment.toString(),
        userId: (editMode && form.ownerUserId) ? form.ownerUserId : userId,
        city: form.city || "",
        state: parsedState,
        address1: form.loc === "new" ? form.addr : "",
        zipCode: parsedZip,
        venue: form.venue || "",
        latitude: form.latitude || null,
        longitude: form.longitude || null,
        visibility: form.visibility || "public",
        testMode: form.testMode || false,
        status: mode === "draft" ? "inactive" : "active",
        isActive: mode !== "draft",
        hasTickets: form.tickType === "tabs" && form.tickets?.length > 0,
        ticketType: form.tickType === "tabs" ? "tabs" : form.tickType === "ext" ? "external" : "free",
      };

      // Publish timestamp: the ticket-fee schedule is locked at PUBLISH time (not when
      // a draft was first created, and not the scheduled event date). Stamp publishedAt
      // the first time an event goes active; preserve it on later edits so re-saving a
      // live event never moves its fee schedule. Drafts get no publishedAt.
      const existingPublishedAt = editData?.publishedAt || null;
      if (mode !== "draft") {
        payload.publishedAt = existingPublishedAt || new Date().toISOString();
      } else if (existingPublishedAt) {
        // Already-published event being saved back to draft: keep the original stamp.
        payload.publishedAt = existingPublishedAt;
      }

      // Attach the selected business so events are correctly associated.
      // businessId comes from the component state (synced with sessionStorage
      // and validated against the org's business list on mount).
      // When no business is explicitly selected, fetch the user's primary business
      // to get the correct _id (don't send userId as businessId — they're different).
      const selectedBizId = selectedBusinessId || null;
      try {
        const bizRes = await getBusiness(userId, selectedBizId || undefined);
        const biz = bizRes?.data || bizRes;
        if (biz?._id) {
          payload.businessId = selectedBizId || biz._id;
        }
        if (biz?.businessCode) {
          payload.businessCode = biz.businessCode;
        }
        // Use business coordinates when location is set to "Business address"
        if (form.loc === "biz") {
          if (!payload.latitude && biz?.latitude) payload.latitude = biz.latitude;
          if (!payload.longitude && biz?.longitude) payload.longitude = biz.longitude;
          // Also fill in address fields from business so backend can geocode if needed
          if (!payload.address1 && biz?.address1) payload.address1 = biz.address1;
          if (!payload.city && biz?.city) payload.city = biz.city;
          if (!payload.state && biz?.state) payload.state = biz.state;
          if ((!payload.zipCode || payload.zipCode === "") && biz?.zipCode) payload.zipCode = biz.zipCode;
        }
      } catch (e) {
        // Non-critical — lambda will resolve businessId if not provided.
        console.warn("Could not resolve business:", e);
        if (selectedBizId) {
          payload.businessId = selectedBizId;
        }
      }

      // Map tickets to API format
      if (form.tickType === "tabs" && form.tickets?.length > 0) {
        payload.tickets = form.tickets.map(t => ({
          option: "Tabs Tickets",
          type: t.type === "Custom" && t.customName ? t.customName : (t.type || "General Admission"),
          price: t.price || "0",
          quantity: t.qty || "0",
          maxPerPurchase: parseInt(t.max) || 10,
          description: t.desc || "",
          showDateId: t.showDateId || "all",
        }));
      } else if (form.tickType === "ext") {
        payload.tickets = [{ option: "External link", type: form.extName || "External Links", link1: form.extUrl || "" }];
      } else {
        payload.tickets = [{ option: "Free", type: form.freeName || "Free Entry" }];
      }

      // Add show dates if applicable
      if (isShows && form.showDates?.length > 0) {
        payload.showDates = form.showDates;
      }

      // Add KPIs if set
      if (form.kpis?.length > 0) {
        payload.kpis = form.kpis;
      }
      if (form.checkpoints) {
        payload.checkpoints = form.checkpoints;
      }
      if (form.channels) {
        payload.channels = form.channels;
      }

      // Create or Update event
      let data;
      if (editMode && eventId) {
        payload._id = eventId;
        const res = await updateEvent(payload);
        data = res.data;
        // Sync sessionStorage so EventsView shows the correct business filter
        if (selectedBusinessId) {
          sessionStorage.setItem("selectedBusinessId", selectedBusinessId);
        }
        toast.success(mode === "draft" ? "Event saved as draft!" : "Event updated!");
      } else {
        const res = await createEvent(payload);
        data = res.data;
        toast.success(mode === "draft" ? "Draft saved!" : "Event Created!");
      }

      // ─── Register a resolvable public event code ──────────────────────────
      // The event QR (https://keeptabs.app/e/{code}) only works if the code is
      // registered with the resolution service (QR_Codes registry). Writing an
      // eventCode onto the event record alone is NOT enough — the resolver reads
      // the registry, so an unregistered code returns 404 ("Event not found").
      // Call /api/codes/generate (idempotent: returns the existing code if one
      // was already registered) and store the returned code on the form so the
      // side panel renders a QR/PDF that actually resolves.
      const savedEventId = data?._id || data?.id;
      const bizCodeForGen = payload.businessCode;
      if (savedEventId && bizCodeForGen && !data?.eventCode) {
        try {
          const genRes = await http.post("/api/codes/generate", {
            entityType: "event",
            entityId: savedEventId,
            businessCode: bizCodeForGen,
          });
          if (genRes.data?.publicCode) {
            data.eventCode = genRes.data.publicCode;
          }
        } catch (genErr) {
          // Non-fatal: the event saved fine. The QR just won't be scannable
          // until a code is generated (via retry on next save or the QR panel).
          console.warn("Event code generation failed:", genErr?.response?.data || genErr?.message);
          toast.info("Event saved. QR code will be available shortly.");
        }
      }
      // Reflect the registered code in the form so the QR/PDF uses the real,
      // resolvable code instead of a placeholder.
      if (data?.eventCode) {
        u("eventCode", data.eventCode);
      }

      // Upload image if a new file was selected
      if (form.mediaFile) {
        try {
          const presignedRes = await getPresignedUrlForEvent({ id: data._id, userId });
          const presignedUrl = presignedRes.data;
          const base64Response = await fetch(form.media);
          const blob = await base64Response.blob();
          await axios.put(presignedUrl, blob, {
            headers: { 'Content-Type': 'image/jpeg' }
          });
          toast.success("Image uploaded successfully!");
        } catch (imgErr) {
          console.error("Image upload error:", imgErr);
          toast.warning("Event created but image upload failed");
        }
      }

      setDone(true);
    } catch (error) {
      console.error("Event save error:", error);
      toast.error(editMode ? "Failed to update event." : "Failed to create event. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // Shared props
  const sp = { f: form, u, next, back, steps };

  const handleSideImageUpload = (file) => {
    u("media", URL.createObjectURL(file));
    u("mediaFile", file);
  };

  return (
    <>
      <style>{G}</style>
      <div className="ecn-wrap" style={{ background: 'var(--ktd-bg, linear-gradient(135deg,#e8f4fd 0%,#dbeeff 35%,#f0f8ff 65%,#e2eeff 100%))' }}>
        {done ? <Done f={form} reset={reset} isShows={isShows} /> : (
          <>
            {/* Title + Step Wizard above the layout */}
            <div className="ecn-header">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <div className="ecn-pg-h" style={{ marginBottom: 0 }}>{editMode ? "Edit Event" : "Create Event"}</div>
                {editMode && form.createdByAi && (
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(0,180,216,0.12)', color: '#0099bb', borderRadius: 99, padding: '5px 12px', fontSize: 12, fontWeight: 600 }}>
                    🤖 AI Published{form.sourceUrl && <a href={form.sourceUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'color-mix(in srgb, #0077cc var(--ktd-text-mix, 100%), #fff)', marginLeft: 4, textDecoration: 'underline' }}>Source ↗</a>}
                  </div>
                )}
              </div>
              <div className="ecn-steps" ref={stepsNavRef} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <button className="ecn-bb" onClick={() => location.state?.draft ? navigate(-1) : navigate("/admin/my-events")} style={{ margin: 0 }}><I n="chevL" s={13} w={2.5} /> <span className="ecn-bb-full">{location.state?.draft ? "Back to Agent" : "Back to Events"}</span><span className="ecn-bb-short">Back</span></button>
                {steps.map(s => (
                  <button key={s.n} className={`ecn-step-btn${step === s.n ? " cur" : step > s.n ? " done" : ""}`} data-step={s.n}>
                    {step > s.n ? "\u2713 " : ""}{s.l}
                  </button>
                ))}
                {editMode && eventId && isUrbanHTXOrg && (
                  <button
                    className="ecn-step-btn"
                    style={{ marginLeft: "auto", background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)", color: "#fff", borderRadius: 8, padding: "6px 14px", fontSize: 12.5, fontWeight: 600, border: "none", cursor: "pointer" }}
                    onClick={() => navigate(`/admin/my-events/${eventId}/experiences`)}
                  >
                    Engagements
                  </button>
                )}
              </div>
            </div>

            <div className="ecn-layout">
              {/* Hide side panel on ticketing step — it uses its own 3-col layout */}
              {!((!isShows && step === (form.visibility === 'private' ? 4 : 3)) || (isShows && step === (form.visibility === 'private' ? 5 : 4))) && (
                <SidePanel f={form} onImageUpload={handleSideImageUpload} businessCode={allBusinesses.find(b => b.linkedBusinessId === selectedBusinessId)?.businessCode || ''} />
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                {step === 1 && <P1 {...sp} editMode={editMode} eventId={eventId} onDelete={() => setShowDeleteModal(true)} allBusinesses={allBusinesses} selectedBusinessId={selectedBusinessId} onBusinessChange={(bizId) => {
                  setSelectedBusinessId(bizId);
                  sessionStorage.setItem("selectedBusinessId", bizId);
                  u("eventCode", "");
                }} previewEventCode={(() => {
                  const bc = allBusinesses.find(b => b.linkedBusinessId === selectedBusinessId)?.businessCode || '';
                  let seg = 'XXXX';
                  if (bc) { const m = bc.match(/BIZ-([A-Z0-9]{4})/); seg = m ? m[1] : bc.replace(/[^A-Z0-9]/g, '').slice(-4) || 'XXXX'; }
                  return `BIZ-${seg}-EVT-${(form.name || '').replace(/[^A-Z0-9]/gi, '').slice(0, 4).toUpperCase() || 'XXXX'}`;
                })()} />}

                {/* Members step — only shown when visibility is private */}
                {form.visibility === 'private' && step === 2 && (
                  <div className="ecn-page">
                    <div className="ecn-card">
                      <div className="ecn-cs"><I n="users" s={13} c="var(--mu)" w={2} /> Private Event Members</div>
                      {eventId ? (
                        <React.Suspense fallback={<div style={{ textAlign: 'center', padding: '20px' }}>Loading members...</div>}>
                          <EventMembers eventId={eventId} visibility={form.visibility} />
                        </React.Suspense>
                      ) : (
                        <div style={{ textAlign: 'center', padding: '30px 20px' }}>
                          <I n="info" s={20} c="var(--te)" w={2} />
                          <p style={{ fontSize: 14, color: 'var(--mu)', marginTop: 12, lineHeight: 1.5 }}>
                            Save this event first to manage the member list and send access codes.
                          </p>
                        </div>
                      )}
                    </div>
                    <div className="ecn-foot">
                      <button className="ecn-bb" onClick={back}>← Back</button>
                      <button className="ecn-bn" onClick={next}>Next →</button>
                    </div>
                  </div>
                )}

                {/* Event flow — step numbers shift +1 when visibility is private */}
                {/* eslint-disable-next-line react/jsx-pascal-case */}
                {!isShows && step === (form.visibility === 'private' ? 3 : 2) && <P_Media {...sp} stepNum={step} />}
                {/* eslint-disable-next-line react/jsx-pascal-case */}
                {!isShows && step === (form.visibility === 'private' ? 4 : 3) && <P_Ticketing {...sp} stepNum={step} />}
                {/* eslint-disable-next-line react/jsx-pascal-case */}
                {!isShows && step === (form.visibility === 'private' ? 5 : 4) && <P_Weather {...sp} goTo={goTo} stepNum={step} />}
                {/* eslint-disable-next-line react/jsx-pascal-case */}
                {!isShows && step === (form.visibility === 'private' ? 6 : 5) && <P_KPIs {...sp} stepNum={step} />}
                {/* eslint-disable-next-line react/jsx-pascal-case */}
                {!isShows && step === (form.visibility === 'private' ? 7 : 6) && <P_Review f={form} goTo={goTo} submit={handleSubmit} back={back} steps={steps} isShows={false} selectedBusinessId={selectedBusinessId} allBusinesses={allBusinesses} eventId={eventId} />}

                {/* Shows flow — step numbers shift +1 when visibility is private */}
                {/* eslint-disable-next-line react/jsx-pascal-case */}
                {isShows && step === (form.visibility === 'private' ? 3 : 2) && <P_ShowDates f={form} u={u} next={next} back={back} maxAdSpaces={maxAdSpaces} existingEventsCount={existingEventsCount} />}
                {/* eslint-disable-next-line react/jsx-pascal-case */}
                {isShows && step === (form.visibility === 'private' ? 4 : 3) && <P_Media {...sp} stepNum={step} />}
                {/* eslint-disable-next-line react/jsx-pascal-case */}
                {isShows && step === (form.visibility === 'private' ? 5 : 4) && <P_Ticketing {...sp} stepNum={step} />}
                {/* eslint-disable-next-line react/jsx-pascal-case */}
                {isShows && step === (form.visibility === 'private' ? 6 : 5) && <P_Weather {...sp} goTo={goTo} stepNum={step} />}
                {/* eslint-disable-next-line react/jsx-pascal-case */}
                {isShows && step === (form.visibility === 'private' ? 7 : 6) && <P_KPIs {...sp} stepNum={step} />}
                {/* eslint-disable-next-line react/jsx-pascal-case */}
                {isShows && step === (form.visibility === 'private' ? 8 : 7) && <P_Review f={form} goTo={goTo} submit={handleSubmit} back={back} steps={steps} isShows={true} selectedBusinessId={selectedBusinessId} allBusinesses={allBusinesses} eventId={eventId} />}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="ecn-modal-overlay" onClick={() => !deleting && setShowDeleteModal(false)}>
          <div className="ecn-modal" onClick={e => e.stopPropagation()}>
            <div className="ecn-modal-icon">
              <I n="warn" s={28} c="#ef4444" w={2} />
            </div>
            <div className="ecn-modal-title">Delete Event?</div>
            <div className="ecn-modal-msg">
              Are you sure you want to delete "<strong>{form.name || 'this event'}</strong>"? This action cannot be undone and all associated data will be permanently removed.
            </div>
            <div className="ecn-modal-btns">
              <button 
                className="ecn-modal-cancel" 
                onClick={() => setShowDeleteModal(false)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button 
                className="ecn-modal-confirm" 
                onClick={handleDeleteEvent}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Delete Event"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default EventCreateNew;
export { P_Weather, DateField };
