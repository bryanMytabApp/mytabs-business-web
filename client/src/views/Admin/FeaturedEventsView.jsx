// FeaturedEventsView — Admin Portal tab for the paid "Featured" placement.
//
// Featured events fill the "Featured" row on the public Discover page
// (mytabs.app/). Admins switch the flag on once a business has paid, with an
// optional end date after which the placement lapses on its own. Only Cognito
// super_admin/admin can change it (enforced by PUT /admin/events/featured).

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { DataGrid, GridToolbarContainer, GridToolbarQuickFilter } from "@mui/x-data-grid";
import { Box, Chip, Switch, TextField } from "@mui/material";
import { toast } from "react-toastify";

import { getAllEvents, setEventFeatured } from "../../services/eventService";

const toTime = (v) => {
  const t = v ? new Date(v).getTime() : NaN;
  return Number.isFinite(t) ? t : null;
};

/** Is the placement live right now (flag on and not past its end date)? */
export const isFeaturedNow = (ev, now = Date.now()) => {
  if (ev.isFeatured !== true) return false;
  const until = toTime(ev.featuredUntil);
  return until == null || until > now;
};

const dateInputValue = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : "");

function Toolbar() {
  return (
    <GridToolbarContainer sx={{ p: 1 }}>
      <GridToolbarQuickFilter placeholder="Search events" />
    </GridToolbarContainer>
  );
}

export default function FeaturedEventsView() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({}); // eventId → true while a write is in flight

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAllEvents();
      const body = res?.data;
      const list = Array.isArray(body) ? body : body?.data || [];
      setEvents(list);
    } catch (err) {
      toast.error("Couldn't load events.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = useCallback(async (row, featured, featuredUntil) => {
    const prev = events;
    setSaving((s) => ({ ...s, [row._id]: true }));
    // Optimistic: flip it in the grid now, roll back if the write fails.
    setEvents((list) =>
      list.map((e) => (e._id === row._id ? { ...e, isFeatured: featured, featuredUntil: featured ? featuredUntil : null } : e))
    );
    try {
      const res = await setEventFeatured({
        userId: row.userId,
        eventId: row._id,
        featured,
        featuredUntil: featured && featuredUntil ? new Date(`${featuredUntil}T23:59:59`).toISOString() : null,
      });
      const saved = res?.data || {};
      setEvents((list) =>
        list.map((e) => (e._id === row._id ? { ...e, isFeatured: saved.isFeatured, featuredUntil: saved.featuredUntil } : e))
      );
      toast.success(featured ? `Featured "${row.name}"` : `Removed "${row.name}" from featured`);
    } catch (err) {
      setEvents(prev);
      const msg = err?.response?.data?.error;
      toast.error(typeof msg === "string" ? msg : "Couldn't update the featured flag.");
    } finally {
      setSaving((s) => {
        const next = { ...s };
        delete next[row._id];
        return next;
      });
    }
  }, [events]);

  const rows = useMemo(() => {
    const now = Date.now();
    return events
      .filter((e) => e && e._id && e.isActive !== false && e.visibility !== "private")
      .filter((e) => {
        const end = toTime(e.endDate) ?? toTime(e.startDate) ?? toTime(e.date);
        return end == null || end >= now;
      })
      .map((e) => ({ ...e, id: e._id, start: toTime(e.startDate) ?? toTime(e.date), live: isFeaturedNow(e, now) }))
      .sort((a, b) => Number(b.live) - Number(a.live) || (a.start ?? 0) - (b.start ?? 0));
  }, [events]);

  const liveCount = rows.filter((r) => r.live).length;

  const columns = [
    {
      field: "imageUrl",
      headerName: "",
      width: 64,
      sortable: false,
      filterable: false,
      renderCell: ({ row }) =>
        row.imageUrl ? (
          <img src={row.imageUrl} alt="" style={{ width: 40, height: 52, objectFit: "cover", borderRadius: 6 }} />
        ) : null,
    },
    { field: "name", headerName: "Event", flex: 1, minWidth: 220 },
    {
      field: "start",
      headerName: "Starts",
      width: 170,
      valueFormatter: ({ value }) => (value ? new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "TBA"),
    },
    { field: "city", headerName: "City", width: 130 },
    {
      field: "live",
      headerName: "Status",
      width: 120,
      renderCell: ({ row }) =>
        row.live ? (
          <Chip label="Featured" size="small" color="warning" />
        ) : row.isFeatured ? (
          <Chip label="Expired" size="small" variant="outlined" />
        ) : null,
    },
    {
      field: "featuredUntil",
      headerName: "Featured until",
      width: 190,
      sortable: false,
      renderCell: ({ row }) => (
        <TextField
          type="date"
          size="small"
          value={dateInputValue(row.featuredUntil)}
          disabled={!row.isFeatured || Boolean(saving[row._id])}
          inputProps={{ "aria-label": `Featured until for ${row.name}`, min: new Date().toISOString().slice(0, 10) }}
          helperText={row.isFeatured && !row.featuredUntil ? "No end date" : " "}
          onChange={(e) => save(row, true, e.target.value || null)}
          sx={{ mt: 1.5 }}
        />
      ),
    },
    {
      field: "isFeatured",
      headerName: "Featured",
      width: 110,
      sortable: false,
      renderCell: ({ row }) => (
        <Switch
          checked={row.isFeatured === true}
          disabled={Boolean(saving[row._id])}
          onChange={(e) => save(row, e.target.checked, dateInputValue(row.featuredUntil) || null)}
          inputProps={{ "aria-label": `Feature ${row.name}` }}
          sx={{
            "& .MuiSwitch-switchBase.Mui-checked": { color: "#F09925" },
            "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": { backgroundColor: "#F09925" },
          }}
        />
      ),
    },
  ];

  return (
    <div>
      <p style={{ margin: "0 0 12px", color: "var(--ktd-ink-soft, #3e5b63)" }}>
        Featured events appear in the Featured row on the mytabs.app front page. {liveCount} live now; the page shows up to 8,
        soonest first.
      </p>
      <Box sx={{ height: 640, width: "100%" }}>
        <DataGrid
          rows={rows}
          columns={columns}
          loading={loading}
          rowHeight={76}
          disableRowSelectionOnClick
          slots={{ toolbar: Toolbar }}
          initialState={{ pagination: { paginationModel: { pageSize: 25 } } }}
          pageSizeOptions={[25, 50, 100]}
        />
      </Box>
    </div>
  );
}
