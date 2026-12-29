import React, {useCallback, useEffect, useRef, useState} from "react";
import {Box, Button, CircularProgress, Dialog, DialogContent, DialogTitle, IconButton} from "@mui/material";
import useMediaQuery from "@mui/material/useMediaQuery";
import CloseIcon from "@mui/icons-material/Close";
import {getJoinUrl} from "../../services/yahnestAds";
import {YG_LINK, YG_NEED_LINK, YG_READY, YG_READY_TIMEOUT_MS, YG_WHO} from "./ygPluginMessages";

/**
 * The YG Ad Agent popup (Requirement 27). Tabs holds only the frame: everything about YG is on YG's own page, so YG can change it without a Tabs release.
 */
const YgAdAgentPopup = ({open, businessId, who, onClose}) => {
  const phone = useMediaQuery("(max-width:600px)");
  const frame = useRef(null);
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState("loading"); // loading | ready | failed
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open) return undefined;
    let live = true;
    setUrl("");
    setStatus("loading");
    getJoinUrl(businessId).then((u) => live && setUrl(u)).catch(() => live && setStatus("failed"));
    // A browser does not report a refused frame, so no ready message in time counts as failed.
    const timer = setTimeout(() => live && setStatus((s) => (s === "loading" ? "failed" : s)), YG_READY_TIMEOUT_MS);
    return () => { live = false; clearTimeout(timer); };
  }, [open, businessId, attempt]);

  const onMessage = useCallback(async (e) => {
    const target = frame.current && frame.current.contentWindow;
    if (!url || !target || e.source !== target) return;
    const origin = new URL(url).origin;
    if (e.origin !== origin) return;
    const type = e.data && e.data.type;
    if (type === YG_READY) {
      setStatus("ready");
      // Fills YG's empty fields only; sent as a message so it is never in an address.
      const name = (who?.name || "").slice(0, 80);
      const email = who?.email || "";
      if (name || email) target.postMessage({type: YG_WHO, name, email}, origin);
    }
    if (type === YG_NEED_LINK) {
      try {
        const token = (await getJoinUrl(businessId)).split("#t=")[1];
        target.postMessage({type: YG_LINK, token}, origin);
      } catch (err) {
        setStatus("failed");
      }
    }
  }, [url, businessId, who]);

  useEffect(() => {
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onMessage]);

  return (
    <Dialog open={open} onClose={onClose} fullScreen={phone} fullWidth aria-labelledby="yg-popup-title"
      PaperProps={{sx: phone ? {} : {maxWidth: "560px", height: "80vh", borderRadius: "16px"}}}>
      <DialogTitle component="div" sx={{display: "flex", alignItems: "center", justifyContent: "space-between", fontFamily: "Outfit, sans-serif", fontWeight: 600}}>
        <span id="yg-popup-title">YG Ad Agent</span>
        <IconButton aria-label="Close" onClick={onClose}><CloseIcon /></IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{position: "relative", p: 0}}>
        {status === "failed" ? (
          <Box role="alert" sx={{height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, p: 3, textAlign: "center"}}>
            <span>YG Ad Agent could not be opened. Try again.</span>
            <Button variant="contained" onClick={() => setAttempt((n) => n + 1)} sx={{textTransform: "none"}}>Try again</Button>
            {url && <Button variant="outlined" href={url} target="_blank" rel="noopener noreferrer" sx={{textTransform: "none"}}>Open in a new tab</Button>}
          </Box>
        ) : (
          <>
            {status === "loading" && (
              <Box sx={{position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center"}}>
                <CircularProgress aria-label="Opening YG Ad Agent" />
              </Box>
            )}
            {url && <iframe ref={frame} title="YG Ad Agent page" src={url} referrerPolicy="origin" style={{display: "block", width: "100%", height: "100%", border: 0, position: "relative"}} />}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default YgAdAgentPopup;
