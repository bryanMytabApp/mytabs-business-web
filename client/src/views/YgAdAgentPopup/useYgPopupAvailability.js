import {useEffect, useState} from "react";
import {getPopupAvailability} from "../../services/yahnestAds";
import {getBusiness} from "../../services/businessService";

const userIdFromToken = () => {
  try {
    return JSON.parse(atob(localStorage.getItem("idToken").split(".")[1].replace(/-/g, "+").replace(/_/g, "/")))["custom:user_id"] || null;
  } catch (e) {
    return null;
  }
};

/** The business the person is working in, and whether the popup is on for it. */
export default function useYgPopupAvailability() {
  const [state, setState] = useState({available: false, businessId: null});
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        let businessId = sessionStorage.getItem("selectedBusinessId");
        const userId = userIdFromToken();
        if (!businessId && userId) businessId = (await getBusiness(userId)).data?._id;
        if (!businessId) return;
        const available = await getPopupAvailability(businessId);
        if (live) setState({available, businessId});
      } catch (e) {
        // Leave the popup off.
      }
    })();
    return () => { live = false; };
  }, []);
  return state;
}
