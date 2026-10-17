import React, { useState, useRef, useCallback } from "react";
import { Card, CardContent, Box, Typography, Chip, Modal } from "@mui/material";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";
import EmojiEventsOutlinedIcon from "@mui/icons-material/EmojiEventsOutlined";
import PollOutlinedIcon from "@mui/icons-material/PollOutlined";
import QuizOutlinedIcon from "@mui/icons-material/QuizOutlined";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import FeedbackOutlinedIcon from "@mui/icons-material/FeedbackOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import CameraAltOutlinedIcon from "@mui/icons-material/CameraAltOutlined";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import StarOutlinedIcon from "@mui/icons-material/StarOutlined";
import LeaderboardOutlinedIcon from "@mui/icons-material/LeaderboardOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import CardGiftcardOutlinedIcon from "@mui/icons-material/CardGiftcardOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CasinoOutlinedIcon from "@mui/icons-material/CasinoOutlined";
import LifecycleActions from "./LifecycleActions";
import config from "../../config.json";
import useTheme from "../../theme/useTheme";

// Base URL of the engagement web app used for the in-card preview iframe.
// Sourced from config.json so it can be pointed at a local dev server
// (e.g. "http://localhost:3005") for testing without code changes.
const ENGAGEMENT_WEB_URL = (config.engagementWebUrl || "https://engage.keeptabs.app").replace(/\/+$/, "");

const ACCENT = "#00A9D6";
const NAVY = "var(--ktd-ink, #0D1B20)";

const STATE_STYLES = {
  Draft: { bg: "var(--ktd-bg, #f2f4f6)", color: "var(--ktd-ink-mute, #8a94a0)", dotColor: "#8a94a0" },
  Scheduled: { bg: "color-mix(in srgb, #e3f2fd var(--ktd-tint, 100%), var(--ktd-panel, #fff))", color: "color-mix(in srgb, #1565C0 var(--ktd-text-mix, 100%), #fff)", dotColor: "#1565C0" },
  Live: { bg: "color-mix(in srgb, #e6f7ec var(--ktd-tint, 100%), var(--ktd-panel, #fff))", color: "#1f9d55", dotColor: "#1f9d55" },
  Paused: { bg: "color-mix(in srgb, #fff3e0 var(--ktd-tint, 100%), var(--ktd-panel, #fff))", color: "#E65100", dotColor: "#E65100" },
  Closed: { bg: "color-mix(in srgb, #ffebee var(--ktd-tint, 100%), var(--ktd-panel, #fff))", color: "color-mix(in srgb, #C62828 var(--ktd-text-mix, 100%), #fff)", dotColor: "#C62828" },
  Analytics: { bg: "color-mix(in srgb, #ede7f6 var(--ktd-tint, 100%), var(--ktd-panel, #fff))", color: "color-mix(in srgb, #4527A0 var(--ktd-text-mix, 100%), #fff)", dotColor: "#4527A0" },
};

/**
 * Map experience type keys to MUI icons.
 */
const TYPE_ICONS = {
  raffles: EmojiEventsOutlinedIcon,
  live_polls: PollOutlinedIcon,
  trivia: QuizOutlinedIcon,
  surveys: InsightsOutlinedIcon,
  pulse_feedback: FeedbackOutlinedIcon,
  prediction_challenges: InsightsOutlinedIcon,
  instant_win: CasinoOutlinedIcon,
  digital_scratch_offs: CardGiftcardOutlinedIcon,
  treasure_hunts: PlaceOutlinedIcon,
  check_in_challenges: CheckCircleOutlineIcon,
  photo_contests: CameraAltOutlinedIcon,
  social_wall: ForumOutlinedIcon,
  ai_concierge: SmartToyOutlinedIcon,
  digital_coupons: LocalOfferOutlinedIcon,
  sponsor_promotions: CampaignOutlinedIcon,
  loyalty_rewards: StarOutlinedIcon,
  leaderboards: LeaderboardOutlinedIcon,
};

const DefaultIcon = ConfirmationNumberOutlinedIcon;

/**
 * Shimmer keyframes for the trophy badge shine effect.
 */
const shimmerKeyframes = `
@keyframes badgeSweep {
  from { transform: skewX(-18deg) translateX(-180%); }
  to { transform: skewX(-18deg) translateX(360%); }
}
@keyframes pulseDot {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}
`;

/**
 * ExperienceCard — polished admin card for displaying an experience instance.
 * Design matches the RaffleAdminCard aesthetic: gradient icon badge, clean pills,
 * stat row with divider, and styled action buttons.
 *
 * Props:
 * - instance: { experienceId, name, experienceType, state, entryCount, eventId }
 * - onAction: (experienceId, action) => void
 * - onClick: (instance) => void
 */
const ExperienceCard = ({ instance, onAction, onClick }) => {
  const { experienceId, name, experienceType, state, entryCount, eventId, engagementCode, drawState } = instance;
  const stateStyle = STATE_STYLES[state] || STATE_STYLES.Draft;
  const { theme } = useTheme();
  const [showPreview, setShowPreview] = useState(false);
  const [showConfigure, setShowConfigure] = useState(false);
  const [previewPos, setPreviewPos] = useState({ x: 0, y: 0 });
  const dragRef = useRef({ dragging: false, startX: 0, startY: 0, origX: 0, origY: 0 });
  const Icon = TYPE_ICONS[experienceType] || DefaultIcon;

  const onDragStart = useCallback((e) => {
    // Only drag from the phone frame/notch area, not the iframe
    if (e.target.tagName === 'IFRAME') return;
    dragRef.current = { dragging: true, startX: e.clientX, startY: e.clientY, origX: previewPos.x, origY: previewPos.y };
    e.currentTarget.style.cursor = 'grabbing';
  }, [previewPos]);

  const onDragMove = useCallback((e) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPreviewPos({ x: dragRef.current.origX + dx, y: dragRef.current.origY + dy });
  }, []);

  const onDragEnd = useCallback((e) => {
    dragRef.current.dragging = false;
    if (e.currentTarget) e.currentTarget.style.cursor = 'grab';
  }, []);

  const handleCardClick = () => {
    if (onClick) onClick(instance);
  };

  const previewUrl = `${ENGAGEMENT_WEB_URL}/e/${experienceId}/enter?test=true&eventId=${eventId || ''}&type=${encodeURIComponent(experienceType || '')}&userToken=${encodeURIComponent(localStorage.getItem('idToken') || '')}`;
  // The iframe keeps the portal's light / dark theme.
  const configureUrl = `/admin/my-events/${eventId}/experiences/${experienceId}/config?embedded=true&theme=${theme}`;

  return (
    <>
      <style>{shimmerKeyframes}</style>
      <Card
        elevation={0}
        sx={{
          borderRadius: "22px",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          cursor: onClick ? "pointer" : "default",
          transition: "border-color 0.2s, box-shadow 0.2s, transform 0.15s",
          border: "1px solid var(--ktd-line, #eef1f3)",
          boxShadow: "0 12px 32px -16px rgba(13,27,42,0.12)",
          position: "relative",
          overflow: "hidden",
          "&:hover": onClick
            ? {
                borderColor: ACCENT,
                boxShadow: "0 20px 44px -18px rgba(13,27,42,0.2)",
                transform: "translateY(-2px)",
              }
            : {},
        }}
        onClick={handleCardClick}
      >
        {/* Accent glow */}
        <Box
          sx={{
            position: "absolute",
            top: -70,
            right: -70,
            width: 180,
            height: 180,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${ACCENT}30, transparent 70%)`,
            pointerEvents: "none",
          }}
        />

        <CardContent sx={{ p: "26px 26px 24px", "&:last-child": { pb: "24px" }, position: "relative" }}>
          {/* Top row: title + pills + icon badge */}
          <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 1.5 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography
                sx={{
                  fontWeight: 900,
                  fontSize: 20,
                  color: NAVY,
                  fontFamily: "'Nunito', sans-serif",
                  letterSpacing: "-0.2px",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  mb: 0.75,
                }}
              >
                {name}
              </Typography>
              <Box sx={{ display: "flex", gap: 1 }}>
                {/* Type pill */}
                <Chip
                  label={experienceType?.replace(/_/g, " ")}
                  size="small"
                  sx={{
                    fontSize: 12,
                    fontWeight: 800,
                    height: 28,
                    borderRadius: "999px",
                    background: `${ACCENT}14`,
                    color: ACCENT,
                    border: `1.5px solid ${ACCENT}40`,
                    textTransform: "capitalize",
                    fontFamily: "'Nunito', sans-serif",
                  }}
                />
                {/* Status pill */}
                <Chip
                  icon={
                    <Box
                      sx={{
                        width: 6,
                        height: 6,
                        borderRadius: "50%",
                        backgroundColor: stateStyle.dotColor,
                        animation: state === "Live" ? "pulseDot 1.6s ease-in-out infinite" : "none",
                        ml: 0.5,
                      }}
                    />
                  }
                  label={state}
                  size="small"
                  sx={{
                    fontSize: 12,
                    fontWeight: 800,
                    height: 28,
                    borderRadius: "999px",
                    background: stateStyle.bg,
                    color: stateStyle.color,
                    fontFamily: "'Nunito', sans-serif",
                    "& .MuiChip-icon": { marginLeft: "8px", marginRight: "-2px" },
                  }}
                />
              </Box>
            </Box>

            {/* Gradient icon badge with shimmer */}
            <Box
              sx={{
                width: 52,
                height: 52,
                borderRadius: "16px",
                flexShrink: 0,
                background: `linear-gradient(150deg, ${ACCENT}, #007a9e)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: `0 10px 20px -8px ${ACCENT}90`,
                position: "relative",
                overflow: "hidden",
              }}
            >
              {/* Shine sweep */}
              <Box
                sx={{
                  position: "absolute",
                  top: "-50%",
                  left: "-60%",
                  width: "50%",
                  height: "220%",
                  background: "linear-gradient(120deg, transparent, rgba(255,255,255,0.6), transparent)",
                  transform: "skewX(-18deg) translateX(-180%)",
                  animation: "badgeSweep 3.2s ease-in-out infinite",
                  animationDelay: "1s",
                }}
              />
              <Icon sx={{ color: "#fff", fontSize: 24, position: "relative", zIndex: 1 }} />
            </Box>
          </Box>

          {/* Event name */}

          {/* Stat row */}
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 2 }}>
            <PeopleOutlineIcon sx={{ color: "var(--ktd-ink-mute, #b7bfc7)", fontSize: 18 }} />
            <Typography sx={{ fontSize: 14, fontWeight: 700, color: "var(--ktd-ink-soft, #6b7684)", fontFamily: "'Nunito', sans-serif" }}>
              Entries:
            </Typography>
            <Typography sx={{ fontSize: 15, fontWeight: 900, color: NAVY, fontFamily: "'Nunito', sans-serif" }}>
              {entryCount ?? 0}
            </Typography>
          </Box>

          {/* Engagement Code */}
          {engagementCode && (
            <Typography sx={{ fontSize: 11, fontWeight: 600, color: "var(--ktd-ink-mute, #9CA3AF)", mt: 1, fontFamily: "'Courier New', monospace", letterSpacing: 0.5 }}>
              {engagementCode}
            </Typography>
          )}

          {/* Divider */}
          <Box sx={{ height: "1px", background: "var(--ktd-bg, #eef1f3)", my: 2.25 }} />

          {/* Action buttons */}
          <Box onClick={(e) => e.stopPropagation()}>
            <LifecycleActions
              state={state}
              drawState={drawState}
              onAction={(action) => {
                onAction && onAction(experienceId, action);
              }}
              onPreview={(e) => {
                if (e) e.stopPropagation();
                setShowPreview(true);
              }}
            />
          </Box>
        </CardContent>
      </Card>

      {/* Mobile Preview Modal — draggable */}
      <Modal
        open={showPreview}
        onClose={() => { setShowPreview(false); setPreviewPos({ x: 0, y: 0 }); }}
        sx={{ display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}
        slotProps={{ backdrop: { sx: { pointerEvents: "auto" } } }}
      >
        <Box
          onClick={(e) => e.stopPropagation()}
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerLeave={onDragEnd}
          sx={{
            width: 390,
            height: 720,
            borderRadius: "32px",
            background: "#1A1A1A",
            p: "12px",
            position: "relative",
            pointerEvents: "auto",
            cursor: "grab",
            transform: `translate(${previewPos.x}px, ${previewPos.y}px)`,
            boxShadow: "0 25px 60px rgba(0,0,0,0.4)",
          }}
        >
          {/* Phone notch */}
          <Box sx={{
            position: "absolute", top: 16, left: "50%", transform: "translateX(-50%)",
            width: 80, height: 24, background: "#1A1A1A", borderRadius: 12, zIndex: 10,
          }} />
          {/* Iframe container */}
          <Box sx={{
            width: "100%", height: "100%", borderRadius: "22px", overflow: "hidden",
            background: "var(--ktd-panel, #fff)",
          }}>
            <iframe
              src={previewUrl}
              title="Engagement Preview"
              style={{ width: "100%", height: "100%", border: "none", display: "block" }}
              // allow: grant the embedded engagement app camera/mic so getUserMedia works
              // for Photo Contest capture. Without this, a cross-origin iframe fails the
              // Permissions-Policy check ("Permission policy 'Camera' check failed") and
              // Safari blocks getUserMedia before prompting the user.
              allow="camera; microphone; fullscreen"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation"
            />
          </Box>
          {/* Close button */}
          <Box
            component="button"
            onClick={() => { setShowPreview(false); setPreviewPos({ x: 0, y: 0 }); }}
            sx={{
              position: "absolute", top: -12, right: -12,
              width: 32, height: 32, borderRadius: "50%",
              background: "var(--ktd-panel, #fff)", border: "2px solid var(--ktd-line, #E5E7EB)",
              display: "flex", alignItems: "center", justifyContent: "center",
              cursor: "pointer", fontSize: 16, fontWeight: 700, color: "var(--ktd-ink-soft, #666)",
              boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
            }}
          >
            ✕
          </Box>
        </Box>
      </Modal>

      {/* Configure/Edit Modal — same phone-frame style with iframe */}
      <Modal
        open={showConfigure}
        onClose={() => setShowConfigure(false)}
        sx={{ display: "flex", alignItems: "center", justifyContent: "center" }}
      >
        <Box
          onClick={(e) => e.stopPropagation()}
          sx={{
            width: 390,
            height: 720,
            borderRadius: "32px",
            background: "#1A1A1A",
            p: "12px",
            position: "relative",
            boxShadow: "0 25px 60px rgba(0,0,0,0.4)",
          }}
        >
          {/* Phone notch */}
          <Box sx={{
            position: "absolute", top: 16, left: "50%", transform: "translateX(-50%)",
            width: 80, height: 24, background: "#1A1A1A", borderRadius: 12, zIndex: 10,
          }} />
          {/* Iframe container */}
          <Box sx={{
            width: "100%", height: "100%", borderRadius: "22px", overflow: "hidden",
            background: "var(--ktd-panel, #fff)",
          }}>
            <iframe
              src={configureUrl}
              title="Engagement Configure"
              style={{ width: "100%", height: "100%", border: "none" }}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation"
            />
          </Box>
          {/* Close button */}
          <Box
            component="button"
            onClick={() => setShowConfigure(false)}
            sx={{
              position: "absolute", top: -12, right: -12,
              width: 32, height: 32, borderRadius: "50%",
              background: "var(--ktd-panel, #fff)", border: "2px solid var(--ktd-line, #E5E7EB)",
              display: "flex", alignItems: "center", justifyContent: "center",
              cursor: "pointer", fontSize: 16, fontWeight: 700, color: "var(--ktd-ink-soft, #666)",
              boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
            }}
          >
            ✕
          </Box>
        </Box>
      </Modal>
    </>
  );
};

export default ExperienceCard;
