import { createContext, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { api, uploadDocument } from './api';
import { ApiError, type DraftCredential, type ResetCredential, type OtpReceipt, type Session, type Submission } from './api-client';
import { bankDetailsPayout, emptyPayout, editablePayout, type PayoutDetails } from './payout-details';
import { paymentPayload } from './signup-payload';

export type AccountRole = 'freelancer' | 'customer';
export type ContactDraft = { name: string; email: string; mobile: string; whatsapp: string; countryCode: string; city: string };
export type BusinessDraft = { company: string; license: string; country: string; region: string; city: string; vat: string };
export type Upload = { uri: string; name: string; mimeType?: string; size?: number };

const emptyContact: ContactDraft = { name: '', email: '', mobile: '', whatsapp: '', countryCode: 'AE', city: '' };
const emptyBusiness: BusinessDraft = { company: '', license: '', country: 'AE', region: '', city: '', vat: '' };
const initialPayments = () => [{ id: 0, details: bankDetailsPayout(emptyPayout()) }];

function useAuthDraft() {
  const [role, setRole] = useState<AccountRole>('freelancer');
  const [contact, setContact] = useState(emptyContact);
  const [business, setBusiness] = useState(emptyBusiness);
  const [documentType, setDocumentType] = useState('Emirates ID');
  const [skipPayout, setSkipPayout] = useState(false);
  const [payoutAccounts, setPayoutAccounts] = useState(initialPayments);
  const payoutSequence = useRef(1);
  function addPayout() {
    const id = payoutSequence.current++;
    setPayoutAccounts(current => [...current, { id, details: editablePayout(emptyPayout(contact.name)) }]);
  }
  function updatePayout(id: number, details: PayoutDetails) {
    setPayoutAccounts(current => current.map(account => account.id === id ? { ...account, details } : account));
  }
  function removePayout(id: number) {
    setPayoutAccounts(current => current.filter((account, index) => index === 0 || account.id !== id));
  }
  const [documentNumber, setDocumentNumber] = useState('');
  const [identityFile, setIdentityFile] = useState<Upload | null>(null);
  const [licenseFile, setLicenseFile] = useState<Upload | null>(null);
  const [resetEmail, setResetEmail] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [signupStarted, setSignupStarted] = useState(false);
  const [maskedSignupEmail, setMaskedSignupEmail] = useState('');
  const [resetVerified, setResetVerified] = useState(false);
  const [session, setSession] = useState<Session | null>(api.current());
  const [restoring, setRestoring] = useState(true);
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [resendAt, setResendAt] = useState(0);
  const draft = useRef<DraftCredential | null>(null);
  const reset = useRef<ResetCredential | null>(null);
  const epoch = useRef(0);
  const uploaded = useRef<{ uri: string; id: number } | null>(null);

  useEffect(() => {
    const unsubscribe = api.subscribe(setSession);
    // Startup restoration is silent. A temporary outage must not discard the
    // saved native login or show an error before the user attempts to sign in.
    void api.refresh({ timeoutMs: 8000 }).catch(() => {}).finally(() => setRestoring(false));
    return unsubscribe;
  }, []);

  function credential() {
    if (!draft.current || Date.parse(draft.current.expiresAt) <= Date.now()) {
      setEmailVerified(false);
      setSignupStarted(false);
      draft.current = null;
      throw new ApiError('Your application session expired. Return to Create account to continue.', 401, 'DRAFT_EXPIRED');
    }
    return draft.current;
  }

  const receipt = (value: OtpReceipt) => setResendAt(Date.now() + value.resendAfterSeconds * 1000);
  async function startSignup(password: string) {
    const active = epoch.current;
    const details = { fullName: contact.name.trim(), email: contact.email.trim().toLowerCase(), mobile: contact.mobile.replace(/[\s()-]/g, ''), whatsapp: contact.whatsapp.replace(/[\s()-]/g, '') || null, password,
      ...(role === 'freelancer' ? { countryCode: contact.countryCode, city: contact.city.trim() } : {}) };
    setEmailVerified(false);
    setMaskedSignupEmail('');
    if (draft.current && Date.parse(draft.current.expiresAt) <= Date.now()) draft.current = null;
    if (draft.current) await api.request(`/auth/signup/${draft.current.userId}`, api.json('PATCH', details), draft.current.draftToken);
    else {
      let created: DraftCredential;
      try { created = await api.request<DraftCredential>('/auth/mobile/signup', api.json('POST', { ...details, role: role.toUpperCase() })); }
      catch (error) {
        if (!(error instanceof ApiError) || error.status !== 409 || error.code !== 'DUPLICATE_RECORD') throw error;
        created = await api.request<DraftCredential>('/auth/mobile/signup/resume', api.json('POST', { email: details.email, password, role: role.toUpperCase() }));
        await api.request(`/auth/signup/${created.userId}`, api.json('PATCH', details), created.draftToken);
      }
      if (active !== epoch.current) throw new ApiError('Application cancelled. Please try again.');
      draft.current = created;
    }
    if (active !== epoch.current) throw new ApiError('Application cancelled. Please try again.');
    setSignupStarted(true);
  }
  async function sendSignupOtp() {
    const current = credential();
    const result = await api.request<OtpReceipt>(`/auth/signup/${current.userId}/email-otp`, api.json('POST'), current.draftToken);
    if (draft.current !== current) throw new ApiError('Application cancelled. Please try again.');
    receipt(result);
    setMaskedSignupEmail(result.maskedEmail ?? '');
    setEmailVerified(Boolean(result.verified));
    return Boolean(result.verified);
  }
  async function verifySignup(otp: string) {
    const current = credential();
    const result = await api.request<{ verified: boolean }>(`/auth/signup/${current.userId}/verify-email`, api.json('POST', { otp }), current.draftToken);
    if (draft.current !== current) throw new ApiError('Application cancelled. Please try again.');
    if (!result.verified) throw new ApiError('Your email could not be verified. Please try again.', 400, 'INVALID_SIGNUP_OTP');
    setEmailVerified(true);
  }
  async function sendResetOtp() {
    reset.current = null; setResetVerified(false);
    receipt(await api.request<OtpReceipt>('/auth/forgot-password/otp', api.json('POST', { email: resetEmail.trim().toLowerCase() })));
  }
  async function verifyReset(otp: string) {
    reset.current = await api.request<ResetCredential>('/auth/forgot-password/verify-otp', api.json('POST', { email: resetEmail.trim().toLowerCase(), otp }));
    setResetVerified(true);
  }
  async function resetPassword(password: string) {
    if (!reset.current || Date.parse(reset.current.expiresAt) <= Date.now()) {
      reset.current = null; setResetVerified(false);
      throw new ApiError('Your reset session expired. Request a new code.');
    }
    await api.request('/auth/reset-password', api.json('POST', { token: reset.current.token, password }));
    reset.current = null; setResetVerified(false);
  }
  async function saveApplicationDetails() {
    const current = credential();
    const file = role === 'customer' ? licenseFile : identityFile;
    if (!file) throw new ApiError('Choose your document to continue.');
    if (uploaded.current?.uri !== file.uri) {
      const id = await uploadDocument(file, role === 'customer' ? 'TRADE_LICENSE' : 'EMIRATES_ID', current.draftToken);
      if (draft.current !== current) throw new ApiError('Application cancelled. Please try again.');
      uploaded.current = { uri: file.uri, id };
    }
    const body = role === 'customer'
      ? { companyName: business.company.trim(), tradeLicenseNumber: business.license.trim(), city: business.city.trim(), emirateOrRegion: business.region.trim(), countryCode: business.country, ...(business.vat.trim() ? { vatNumber: business.vat.trim() } : {}), tradeLicenseFileIds: [uploaded.current.id] }
      : { identityDocumentType: documentType === 'Passport' ? 'PASSPORT' : 'EMIRATES_ID', nationalIdOrPassport: documentNumber.trim(), city: contact.city.trim(), countryCode: contact.countryCode, emiratesIdFileIds: [uploaded.current.id],
        ...paymentPayload(skipPayout, payoutAccounts.map(account => account.details)) };
    await api.request(`/auth/signup/${current.userId}`, api.json('PATCH', body), current.draftToken);
    if (draft.current !== current) throw new ApiError('Application cancelled. Please try again.');
  }
  async function submitApplication() {
    const current = credential();
    let result: Submission;
    try { result = await api.request<Submission>(`/auth/signup/${current.userId}/submit`, api.json('POST', {}), current.draftToken); }
    catch (error) {
      if (draft.current === current && error instanceof ApiError && error.code === 'EMAIL_NOT_VERIFIED') setEmailVerified(false);
      throw error;
    }
    if (draft.current !== current) throw new ApiError('Application cancelled. Please try again.');
    setSubmission(result);
    draft.current = null;
    uploaded.current = null;
  }

  function clearDraft() {
    epoch.current++; draft.current = null; reset.current = null; uploaded.current = null;
    setSubmission(null); setResendAt(0);
    setContact(emptyContact);
    setBusiness(emptyBusiness);
    setDocumentType('Emirates ID');
    setSkipPayout(false); setPayoutAccounts(initialPayments());
    setDocumentNumber('');
    setIdentityFile(null);
    setLicenseFile(null);
    setEmailVerified(false);
    setSignupStarted(false); setMaskedSignupEmail('');
    setResetEmail('');
    setResetVerified(false);
  }

  function chooseRole(next: AccountRole) {
    if (role !== next) clearDraft();
    setRole(next);
  }

  return {
    role, chooseRole, contact, setContact, business, setBusiness,
    documentType, setDocumentType, documentNumber, setDocumentNumber,
    skipPayout, setSkipPayout, payoutAccounts, addPayout, updatePayout, removePayout,
    identityFile, setIdentityFile, licenseFile, setLicenseFile,
    resetEmail, setResetEmail, emailVerified, setEmailVerified,
    resetVerified, setResetVerified, clearDraft,
    session, restoring, submission, resendAt,
    signupStarted, maskedSignupEmail, startSignup, saveApplicationDetails, sendSignupOtp, verifySignup, sendResetOtp, verifyReset, resetPassword, submitApplication,
  };
}

const AuthContext = createContext<ReturnType<typeof useAuthDraft> | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const value = useAuthDraft();
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider');
  return value;
}
