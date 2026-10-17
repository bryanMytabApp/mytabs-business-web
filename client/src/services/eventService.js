import http from "../utils/axios/http";

export const createEvent = (params) => {
  return http.post('/event', params)
};

export const updateEvent = (params) => {
  return http.put('/event', params)
};

export const deleteEvent = (params) => {
  return http.post('/event/delete', params)
};

export const getEventsByUserId = async (userId) => {
  // The http interceptor attaches the X-Business-Id header when a business is
  // selected, so the backend resolves the correct business partition. Events
  // are created and read under the same (business) partition, so a single
  // fetch is sufficient.
  return http.get(`/event/${userId}/all`);
};

export const getEvent = (userId, eventId) => {
  return http.get(`/event/${userId}/id/${eventId}`)
};

export const getPresignedUrlForEvent = (data) => {
  return http.post(`/event/presigned-url`, data)
};

// All events, including test-mode ones when the caller is a Tabs admin
// (getAllEvents widens visibility from the bearer token's Cognito groups).
export const getAllEvents = () => {
  return http.get(`/events/all`)
};

// Admin-only: paid "Featured" placement on the keeptabs.app Discover page.
// featuredUntil (ISO date) is optional; omit it for an open-ended placement.
export const setEventFeatured = ({ userId, eventId, featured, featuredUntil = null }) => {
  return http.put(`/admin/events/featured`, { userId, eventId, featured, featuredUntil })
};
