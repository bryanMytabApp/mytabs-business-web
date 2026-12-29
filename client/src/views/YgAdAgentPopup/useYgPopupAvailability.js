import {useEffect, useState} from "react";
import {getPopupAvailability} from "../../services/yahnestAds";
import {getBusiness} from "../../services/businessService";

const claims = () => {
  try {
    return JSON.parse(atob(localStorage.getItem("idToken").split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch (e) {
    return {};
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
        const {"custom:user_id": userId, email = ""} = claims();
        if (!businessId && userId) businessId = (await getBusiness(userId)).data?._id;
        if (!businessId) return;
        const available = await getPopupAvailability(businessId);
        let name = "";
        if (available && userId) {
          // A name that cannot be read only means YG's field starts empty.
          name = await getBusiness(userId, businessId).then((r) => r.data?.name || "").catch(() => "");
        }
        if (live) setState({available, businessId, who: {name, email}});
      } catch (e) {
        // Leave the popup off.
      }
    })();
    return () => { live = false; };
  }, []);
  return state;
}
