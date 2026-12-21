import axios from 'axios';

// -- organization routing ----------------------------------------------------
// Public pages resolve their organization from the Host header, or from an
// explicit /o/<slug> path prefix (sent to the API as X-Org-Slug). Admin pages
// work inside one organization at a time; super admins can switch, which is
// sent as X-Org-Context and remembered per browser.

const ORG_PATH = /^\/o\/([a-z0-9-]+)(\/|$)/;
const ADMIN_ORG_KEY = 'adminOrgContext';

export const orgSlugFromPath = (pathname = window.location.pathname) => pathname.match(ORG_PATH)?.[1] || null;

// Prefix for public links: '' on an org's own domain, '/o/<slug>' otherwise.
export const sitePrefix = () => {
  const slug = orgSlugFromPath();
  return slug ? `/o/${slug}` : '';
};

export const getAdminOrgContext = () => localStorage.getItem(ADMIN_ORG_KEY);
export const setAdminOrgContext = (id) => {
  if (id) localStorage.setItem(ADMIN_ORG_KEY, String(id));
  else localStorage.removeItem(ADMIN_ORG_KEY);
};

// Absolute URL for a path on an organization's public site.
export const absoluteUrl = (url) => (url && url.startsWith('/') ? `${window.location.origin}${url}` : url);

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const slug = orgSlugFromPath();
  if (slug) config.headers['X-Org-Slug'] = slug;
  const context = getAdminOrgContext();
  if (context && window.location.pathname.startsWith('/admin')) config.headers['X-Org-Context'] = context;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname;
      const isAdminRoute = path.startsWith('/admin');
      // The setup page is used signed out (and while a pending sign-in expires).
      const isLoginPage = path === '/admin/login' || path === '/admin/setup';
      const isAuthCheck = error.config?.url === '/auth/me';
      if (isAdminRoute && !isLoginPage && !isAuthCheck) {
        window.location.href = '/admin/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;

const upload = (url, file, onProgress) => {
  const formData = new FormData();
  formData.append('file', file);
  return api.post(url, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onProgress,
  });
};

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export const authAPI = {
  login: (username, password) => api.post('/auth/login', { username, password }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  context: () => api.get('/auth/context'),
  // Second step of sign-in (two-factor)
  pending: () => api.get('/auth/2fa/pending'),
  setupDetails: () => api.get('/auth/2fa/setup'),
  confirmSetup: (code) => api.post('/auth/2fa/setup', { code }),
  verify: (code) => api.post('/auth/2fa/verify', { code }),
  verifyRecovery: (recoveryCode) => api.post('/auth/2fa/verify', { recovery_code: recoveryCode }),
  // Setup links (invites and account resets) sent by an admin
  linkDetails: (token) => api.get('/auth/setup', { params: { token } }),
  redeemLink: (token, data) => api.post('/auth/setup', { token, ...data }),
};

export const accountAPI = {
  get: () => api.get('/account'),
  changePassword: (currentPassword, newPassword) =>
    api.put('/account/password', { current_password: currentPassword, new_password: newPassword }),
  regenerateRecoveryCodes: (code) => api.post('/account/recovery-codes', { code }),
  updateNotifications: (prefs) => api.put('/account/notifications', prefs),
};

// Background job activity for the current organization.
export const jobsAPI = {
  list: (params = {}) => api.get('/admin/jobs', { params }),
  retry: (id) => api.post(`/admin/jobs/${id}/retry`),
};

// -- public site ---------------------------------------------------------------

export const siteAPI = {
  get: () => api.get('/site'),
  trackLanding: () => api.post('/track', { kind: 'landing', ref: document.referrer || null }),
  sendInquiry: (data) => api.post('/inquiries', data),
};

export const galleriesAPI = {
  listPublic: () => api.get('/galleries'),
  // track=1 records a visit; pass it only on the first load of a gallery page
  getBySlug: (slug, { key, track } = {}) => api.get(`/galleries/${slug}`, {
    params: { key: key || undefined, track: track ? 1 : undefined, ref: track ? document.referrer || undefined : undefined },
  }),
  preview: (slug) => api.get(`/galleries/${slug}/preview`),
  authenticate: (slug, password) => api.post(`/galleries/${slug}/authenticate`, { password }),
  submitEmail: (slug, email) => api.post(`/galleries/${slug}/submit-email`, { email }),

  listAll: () => api.get('/admin/galleries'),
  create: (data) => api.post('/admin/galleries', data),
  get: (id) => api.get(`/admin/galleries/${id}`),
  update: (id, data) => api.put(`/admin/galleries/${id}`, data),
  delete: (id) => api.delete(`/admin/galleries/${id}`),
  getAccessLogs: (id, page = 1, perPage = 50) => api.get(`/admin/galleries/${id}/access-logs`, { params: { page, per_page: perPage } }),
  clearCache: (id, type) => api.post(`/admin/galleries/${id}/clear-cache`, { type }),
  moveToOrganization: (id, organizationId) => api.post(`/admin/galleries/${id}/move`, { organization_id: organizationId }),
  // Google Drive folder imports
  drivePreview: (url) => api.post('/admin/galleries/drive-preview', { url }),
  createFromDrive: (url, name, isPublic) => api.post('/admin/galleries/import-drive', { url, name, is_public: isPublic }),
  importFromDrive: (id, url) => api.post(`/admin/galleries/${id}/import-drive`, { url }),
};

// Client favorites on a proofing gallery (public side).
export const proofingAPI = {
  get: (slug) => api.get(`/galleries/${slug}/proofing`),
  start: (slug, name, email) => api.post(`/galleries/${slug}/proofing/start`, { name, email }),
  addFavorite: (slug, imageId, note) => api.put(`/galleries/${slug}/proofing/favorites/${imageId}`, note === undefined ? {} : { note }),
  removeFavorite: (slug, imageId) => api.delete(`/galleries/${slug}/proofing/favorites/${imageId}`),
  updateNote: (slug, note) => api.put(`/galleries/${slug}/proofing`, { note }),
  submit: (slug) => api.post(`/galleries/${slug}/proofing/submit`),
};

// Photographer side of proofing and client sharing.
export const sharingAPI = {
  createLink: (galleryId, { enableProofing = false, enableWatermark = false } = {}) =>
    api.post(`/admin/galleries/${galleryId}/share-link`, { enable_proofing: enableProofing, enable_watermark: enableWatermark }),
  revokeLink: (galleryId) => api.delete(`/admin/galleries/${galleryId}/share-link`),
  selections: (galleryId) => api.get(`/admin/galleries/${galleryId}/proofing`),
  reopen: (galleryId, selectionId) => api.post(`/admin/galleries/${galleryId}/proofing/${selectionId}/reopen`),
  remove: (galleryId, selectionId) => api.delete(`/admin/galleries/${galleryId}/proofing/${selectionId}`),
};

export const imagesAPI = {
  upload: (galleryId, file, onProgress) => upload(`/admin/galleries/${galleryId}/images`, file, onProgress),
  delete: (id) => api.delete(`/admin/images/${id}`),
  deleteAll: (galleryId) => api.delete(`/admin/galleries/${galleryId}/images`),
  regenerateThumbnail: (galleryId, imageId) => api.post(`/admin/galleries/${galleryId}/regenerate-thumbnail/${imageId}`),
  regenerateWatermark: (galleryId, imageId) => api.post(`/admin/galleries/${galleryId}/regenerate-watermark/${imageId}`),
  uploadWatermarkImage: (galleryId, file) => upload(`/admin/galleries/${galleryId}/watermark-image`, file),
  deleteWatermarkImage: (galleryId) => api.delete(`/admin/galleries/${galleryId}/watermark-image`),
  updateVisibility: (id, isHidden) => api.put(`/admin/images/${id}/visibility`, { is_hidden: isHidden }),
  setAllVisibility: (galleryId, isHidden) => api.put(`/admin/galleries/${galleryId}/images/visibility`, { is_hidden: isHidden }),
  updateOrder: (id, order) => api.put(`/admin/images/${id}/order`, { order }),
};

export const downloadsAPI = {
  requestZip: (slug) => api.post(`/galleries/${slug}/download`),
  checkStatus: (taskId) => api.get(`/downloads/${taskId}/status`),
  downloadFile: (taskId) => `/api/downloads/${taskId}/file`,
};

// -- organization admin ----------------------------------------------------------

export const orgAPI = {
  get: () => api.get('/admin/org'),
  update: (data) => api.put('/admin/org', data),
  uploadAsset: (kind, file) => upload(`/admin/org/assets/${kind}`, file),
  deleteAsset: (kind) => api.delete(`/admin/org/assets/${kind}`),
  analytics: (days = 30) => api.get('/admin/analytics', { params: { days, tz: tz() } }),
  auditLogs: (page = 1) => api.get('/admin/audit-logs', { params: { page } }),
  legalTemplates: () => api.get('/admin/legal-templates'),
};

// The order public galleries appear in on the landing page.
export const landingOrderAPI = {
  get: () => api.get('/admin/landing-order'),
  save: (galleryIds) => api.put('/admin/landing-order', { gallery_ids: galleryIds }),
  reset: () => api.delete('/admin/landing-order'),
  saveFeatured: (galleryIds) => api.put('/admin/landing-order/featured', { gallery_ids: galleryIds }),
};

// Organization-wide Google Drive sync: one watched folder, a private gallery per subfolder.
export const driveSyncAPI = {
  get: () => api.get('/admin/drive-sync'),
  preview: (url) => api.post('/admin/drive-sync/preview', { url }),
  connect: (data) => api.post('/admin/drive-sync', data),
  update: (data) => api.put('/admin/drive-sync', data),
  disconnect: () => api.delete('/admin/drive-sync'),
  syncNow: () => api.post('/admin/drive-sync/sync'),
  allowFolder: (id) => api.post(`/admin/drive-sync/folders/${id}/allow`),
  ignoreFolder: (id) => api.post(`/admin/drive-sync/folders/${id}/ignore`),
};

export const membersAPI = {
  list: () => api.get('/admin/members'),
  create: (data) => api.post('/admin/members', data),
  update: (id, data) => api.put(`/admin/members/${id}`, data),
  delete: (id) => api.delete(`/admin/members/${id}`),
  invite: (data) => api.post('/admin/invites', data),
  links: () => api.get('/admin/links'),
  revokeLink: (id) => api.delete(`/admin/links/${id}`),
  resetLink: (id, sendEmail) => api.post(`/admin/members/${id}/reset-link`, { send_email: sendEmail }),
};

export const inquiriesAPI = {
  list: (status = 'inbox') => api.get('/admin/inquiries', { params: { status } }),
  update: (id, data) => api.put(`/admin/inquiries/${id}`, data),
  delete: (id) => api.delete(`/admin/inquiries/${id}`),
};

// -- platform (super admin) ------------------------------------------------------

export const platformAPI = {
  analytics: (days = 30) => api.get('/platform/analytics', { params: { days, tz: tz() } }),
  listOrgs: () => api.get('/platform/organizations'),
  getOrg: (id) => api.get(`/platform/organizations/${id}`),
  orgAnalytics: (id, days = 30) => api.get(`/platform/organizations/${id}/analytics`, { params: { days, tz: tz() } }),
  createOrg: (data) => api.post('/platform/organizations', data),
  updateOrg: (id, data) => api.put(`/platform/organizations/${id}`, data),
  deleteOrg: (id, confirm) => api.delete(`/platform/organizations/${id}`, { data: { confirm } }),
  addDomain: (id, domain, isPrimary = false) => api.post(`/platform/organizations/${id}/domains`, { domain, is_primary: isPrimary }),
  makePrimaryDomain: (id, domainId) => api.put(`/platform/organizations/${id}/domains/${domainId}`),
  removeDomain: (id, domainId) => api.delete(`/platform/organizations/${id}/domains/${domainId}`),
  uploadAsset: (id, kind, file) => upload(`/platform/organizations/${id}/assets/${kind}`, file),
  deleteAsset: (id, kind) => api.delete(`/platform/organizations/${id}/assets/${kind}`),
  listUsers: () => api.get('/platform/users'),
  createUser: (data) => api.post('/platform/users', data),
  updateUser: (id, data) => api.put(`/platform/users/${id}`, data),
  deleteUser: (id) => api.delete(`/platform/users/${id}`),
  auditLogs: (page = 1, organizationId) => api.get('/platform/audit-logs', { params: { page, organization_id: organizationId || undefined } }),
  resetTwoFactor: (id) => api.post(`/platform/users/${id}/reset-2fa`),
  invite: (data) => api.post('/platform/invites', data),
  links: () => api.get('/platform/links'),
  revokeLink: (id) => api.delete(`/platform/links/${id}`),
  resetLink: (id, sendEmail) => api.post(`/platform/users/${id}/reset-link`, { send_email: sendEmail }),
  userNotifications: (id) => api.get(`/platform/users/${id}/notifications`),
  updateUserNotifications: (id, data) => api.put(`/platform/users/${id}/notifications`, data),
  addOrgMember: (orgId, userId, role) => api.post(`/platform/organizations/${orgId}/members`, { user_id: userId, role }),
  updateOrgMember: (orgId, userId, role) => api.put(`/platform/organizations/${orgId}/members/${userId}`, { role }),
  removeOrgMember: (orgId, userId) => api.delete(`/platform/organizations/${orgId}/members/${userId}`),
  jobs: (params = {}) => api.get('/platform/jobs', { params }),
  retryJob: (id) => api.post(`/platform/jobs/${id}/retry`),
  system: () => api.get('/platform/system'),
  emailStatus: () => api.get('/platform/email'),
  connectGoogle: () => api.post('/platform/email/google/start'),
  disconnectEmail: () => api.delete('/platform/email/google'),
  sendTestEmail: (to) => api.post('/platform/email/test', { to }),
};
