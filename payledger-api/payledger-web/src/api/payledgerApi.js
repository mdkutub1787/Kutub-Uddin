import axiosClient from './axiosClient';

const unwrap = (promise) => promise.then((res) => res.data);

export const authApi = {
  checkUsername: (username) =>
    unwrap(
      axiosClient.get('/auth/check-username', {
        params: { username },
      })
    ),
  register: (payload) => unwrap(axiosClient.post('/auth/register', payload)),
  verifyEmail: (payload) =>
    unwrap(axiosClient.post('/auth/verify-email', payload)),
  resendVerification: (email) =>
    unwrap(axiosClient.post('/auth/resend-verification', { email })),
  login: (payload) => unwrap(axiosClient.post('/auth/login', payload)),
  logout: (refreshToken) =>
    unwrap(axiosClient.post('/auth/logout', { refreshToken })),
  logoutAll: () => unwrap(axiosClient.post('/auth/logout-all')),
  forgotPassword: (email) =>
    unwrap(axiosClient.post('/auth/forgot-password', { email })),
  resetPassword: (payload) =>
    unwrap(axiosClient.post('/auth/reset-password', payload)),
};

export const userApi = {
  getProfile: () => unwrap(axiosClient.get('/users/me')),
  updateProfile: (payload) => unwrap(axiosClient.put('/users/me', payload)),
  changePassword: (payload) =>
    unwrap(axiosClient.patch('/users/me/password', payload)),
};

export const walletApi = {
  list: () => unwrap(axiosClient.get('/wallets')),
  getByNumber: (walletNumber) =>
    unwrap(axiosClient.get(`/wallets/${encodeURIComponent(walletNumber)}`)),
  lookup: (target, currency = 'BDT') =>
    unwrap(
      axiosClient.get('/wallets/lookup', {
        params: { target, currency },
      })
    ),
  create: (currency) => unwrap(axiosClient.post('/wallets', { currency })),
};

export const transactionApi = {
  getQuote: (amount, currency) =>
    unwrap(
      axiosClient.get('/transactions/quote', {
        params: { amount, currency },
      })
    ),
  deposit: (payload) =>
    unwrap(axiosClient.post('/transactions/deposit', payload)),
  withdraw: (payload) =>
    unwrap(axiosClient.post('/transactions/withdraw', payload)),
  transfer: (payload) =>
    unwrap(axiosClient.post('/transactions/transfer', payload)),
  getWalletTransactions: (walletNumber, page = 0, size = 15) =>
    unwrap(
      axiosClient.get(
        `/transactions/wallet/${encodeURIComponent(walletNumber)}`,
        { params: { page, size } }
      )
    ),
  getWalletLedger: (walletNumber, page = 0, size = 20) =>
    unwrap(
      axiosClient.get(
        `/transactions/wallet/${encodeURIComponent(walletNumber)}/ledger`,
        { params: { page, size } }
      )
    ),
  getByReference: (referenceId) =>
    unwrap(
      axiosClient.get(`/transactions/${encodeURIComponent(referenceId)}`)
    ),
  getReceipt: (referenceId) =>
    unwrap(
      axiosClient.get(
        `/transactions/${encodeURIComponent(referenceId)}/receipt`
      )
    ),
};

export const beneficiaryApi = {
  list: () => unwrap(axiosClient.get('/beneficiaries')),
  add: (payload) => unwrap(axiosClient.post('/beneficiaries', payload)),
  update: (beneficiaryId, nickname) =>
    unwrap(
      axiosClient.put(`/beneficiaries/${beneficiaryId}`, { nickname })
    ),
  remove: (beneficiaryId) =>
    unwrap(axiosClient.delete(`/beneficiaries/${beneficiaryId}`)),
};

export const notificationApi = {
  list: (page = 0, size = 20) =>
    unwrap(axiosClient.get('/notifications', { params: { page, size } })),
  unreadCount: () => unwrap(axiosClient.get('/notifications/unread-count')),
  markRead: (notificationId) =>
    unwrap(axiosClient.patch(`/notifications/${notificationId}/read`)),
  markAllRead: () => unwrap(axiosClient.patch('/notifications/read-all')),
};

export const adminApi = {
  cashIn: (payload) => unwrap(axiosClient.post('/admin/cash-in', payload)),
  updateRole: (payload) =>
    unwrap(axiosClient.patch('/admin/users/role', payload)),
  freezeWallet: (walletNumber) =>
    unwrap(
      axiosClient.patch(
        `/admin/wallets/${encodeURIComponent(walletNumber)}/freeze`
      )
    ),
  unfreezeWallet: (walletNumber) =>
    unwrap(
      axiosClient.patch(
        `/admin/wallets/${encodeURIComponent(walletNumber)}/unfreeze`
      )
    ),
  reverseTransaction: (referenceId) =>
    unwrap(
      axiosClient.post(
        `/admin/transactions/${encodeURIComponent(referenceId)}/reverse`
      )
    ),
};
