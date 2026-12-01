import React from 'react';
import { Building2, Sprout } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ALL_LANGUAGES } from '../translations';

interface RegistrationFormProps {
  role: 'farmer' | 'buyer';
  setRole: (role: 'farmer' | 'buyer') => void;
  name: string;
  setName: (name: string) => void;
  mobile: string;
  setMobile: (mobile: string) => void;
  otp: string;
  setOtp: (otp: string) => void;
  otpSent: boolean;
  developmentOtp: string | null;
  onSendOtp: () => void;
  sendingOtp: boolean;
  email: string;
  setEmail: (email: string) => void;
  district: string;
  setDistrict: (district: string) => void;
  state: string;
  setState: (state: string) => void;
  preferredLanguage: string;
  setPreferredLanguage: (language: string) => void;
  farmSize: string;
  setFarmSize: (size: string) => void;
  primaryCrops: string;
  setPrimaryCrops: (crops: string) => void;
  companyName: string;
  setCompanyName: (company: string) => void;
  businessType: string;
  setBusinessType: (type: string) => void;
  gstNumber: string;
  setGstNumber: (gst: string) => void;
  password: string;
  setPassword: (password: string) => void;
  confirmPassword: string;
  setConfirmPassword: (password: string) => void;
  loading: boolean;
  error: string | null;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onSwitchToLogin: () => void;
}

const inputClass =
  'w-full rounded-lg border border-emerald-100/20 px-3.5 py-3 text-sm';
const labelClass = 'mb-2 block text-sm font-semibold text-white';

export function RegistrationForm(props: RegistrationFormProps) {
  return (
    <div className="min-h-screen flex flex-col justify-center px-4 py-8">
      <div className="mx-auto w-full max-w-6xl">
        <div className="mb-5 flex items-center justify-between">
          <Link to="/" className="text-sm font-medium text-slate-300 hover:text-white">
            ← Back to AgriConnect AI
          </Link>
          <span className="text-xs text-slate-400">JNNCE Shivamogga</span>
        </div>

        <section className="rounded-3xl border border-emerald-300/20 bg-[#123b2e] p-6 shadow-2xl sm:p-10">
          <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-3xl font-bold text-white sm:text-4xl">Create Your Free Account</h1>
              <p className="mt-2 text-sm text-emerald-100 sm:text-base">
                Farmers register &amp; trade 100% free. Buyers fund wallets only when ready to pay.
              </p>
            </div>

            <div className="inline-flex self-start overflow-hidden rounded-lg border border-emerald-300/40 md:self-auto">
              <button
                type="button"
                onClick={() => props.setRole('farmer')}
                aria-pressed={props.role === 'farmer'}
                className={`flex items-center gap-2 px-3 py-2 text-sm font-semibold ${
                  props.role === 'farmer' ? 'bg-emerald-400/15 text-emerald-200' : 'text-slate-300'
                }`}
              >
                <Sprout className="h-4 w-4" />
                Farmer (Free)
              </button>
              <button
                type="button"
                onClick={() => props.setRole('buyer')}
                aria-pressed={props.role === 'buyer'}
                className={`flex items-center gap-2 border-l border-emerald-300/40 px-3 py-2 text-sm font-semibold ${
                  props.role === 'buyer' ? 'bg-emerald-400/15 text-emerald-200' : 'text-slate-300'
                }`}
              >
                <Building2 className="h-4 w-4" />
                Buyer
              </button>
            </div>
          </div>

          {props.error && (
            <div className="mb-5 rounded-lg border border-red-300/30 bg-red-500/10 p-3 text-sm text-red-100">
              {props.error}
            </div>
          )}

          <form onSubmit={props.onSubmit} className="space-y-5">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label className={labelClass} htmlFor="register-name">Full Name *</label>
                <input
                  id="register-name"
                  className={inputClass}
                  type="text"
                  autoComplete="name"
                  required
                  value={props.name}
                  onChange={(event) => props.setName(event.target.value)}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="register-language">Preferred Language *</label>
                <select
                  id="register-language"
                  className={inputClass}
                  required
                  value={props.preferredLanguage}
                  onChange={(event) => props.setPreferredLanguage(event.target.value)}
                >
                  {ALL_LANGUAGES.map((language) => (
                    <option key={language.code} value={language.code}>
                      {language.name} ({language.native})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label className={labelClass} htmlFor="register-mobile">Mobile Number *</label>
                <div className="flex">
                  <span className="inline-flex items-center rounded-l-lg border border-r-0 border-emerald-100/20 bg-black/20 px-4 text-white">
                    +91
                  </span>
                  <input
                    id="register-mobile"
                    className={`${inputClass} min-w-0 flex-1 rounded-none`}
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    pattern="[0-9]{10}"
                    maxLength={10}
                    required
                    value={props.mobile}
                    onChange={(event) => props.setMobile(event.target.value.replace(/\D/g, '').slice(0, 10))}
                  />
                  <button
                    type="button"
                    onClick={props.onSendOtp}
                    disabled={props.sendingOtp || props.mobile.length !== 10}
                    className="rounded-r-lg border border-emerald-300/50 px-4 text-sm font-semibold text-emerald-200 disabled:opacity-50"
                  >
                    {props.sendingOtp ? 'Sending...' : props.otpSent ? 'Resend OTP' : 'Send OTP'}
                  </button>
                </div>
              </div>
              <div>
                <label className={labelClass} htmlFor="register-otp">OTP Verification Code *</label>
                <input
                  id="register-otp"
                  className={inputClass}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={props.otp}
                  onChange={(event) => props.setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit OTP"
                />
              </div>
            </div>

            {props.developmentOtp ? (
              <div className="rounded-lg border border-emerald-300/30 bg-emerald-400/10 p-3 text-sm text-emerald-100">
                <strong>Development-Mode OTP:</strong>{' '}
                <code className="font-mono">{props.developmentOtp}</code> (Enter this code above to verify)
              </div>
            ) : props.otpSent ? (
              <p className="text-sm text-emerald-100">OTP sent. Check your SMS messages.</p>
            ) : null}

            <div className="grid grid-cols-1 gap-5 md:grid-cols-4">
              <div className="md:col-span-2">
                <label className={labelClass} htmlFor="register-email">Email (Optional)</label>
                <input
                  id="register-email"
                  className={inputClass}
                  type="email"
                  autoComplete="email"
                  value={props.email}
                  onChange={(event) => props.setEmail(event.target.value)}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="register-district">District *</label>
                <input
                  id="register-district"
                  className={inputClass}
                  type="text"
                  required
                  placeholder="e.g. Mandya"
                  value={props.district}
                  onChange={(event) => props.setDistrict(event.target.value)}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="register-state">State *</label>
                <input
                  id="register-state"
                  className={inputClass}
                  type="text"
                  required
                  value={props.state}
                  onChange={(event) => props.setState(event.target.value)}
                />
              </div>
            </div>

            {props.role === 'buyer' ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-4">
                <div className="md:col-span-2">
                  <label className={labelClass} htmlFor="register-company">Business / Company Name</label>
                  <input
                    id="register-company"
                    className={inputClass}
                    type="text"
                    value={props.companyName}
                    onChange={(event) => props.setCompanyName(event.target.value)}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="register-buyer-type">Buyer Type</label>
                  <select
                    id="register-buyer-type"
                    className={inputClass}
                    value={props.businessType}
                    onChange={(event) => props.setBusinessType(event.target.value)}
                  >
                    <option>Retailer</option>
                    <option>Wholesale Trader</option>
                    <option>Food Processor</option>
                    <option>Exporter</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor="register-gst">GST (Optional)</label>
                  <input
                    id="register-gst"
                    className={inputClass}
                    type="text"
                    value={props.gstNumber}
                    onChange={(event) => props.setGstNumber(event.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="register-farm-size">Farm Size (Acres)</label>
                  <input
                    id="register-farm-size"
                    className={inputClass}
                    type="number"
                    min="0"
                    step="0.5"
                    value={props.farmSize}
                    onChange={(event) => props.setFarmSize(event.target.value)}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="register-crops">Primary Crops</label>
                  <input
                    id="register-crops"
                    className={inputClass}
                    type="text"
                    value={props.primaryCrops}
                    onChange={(event) => props.setPrimaryCrops(event.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label className={labelClass} htmlFor="register-password">Password (min 8 chars) *</label>
                <input
                  id="register-password"
                  className={inputClass}
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={props.password}
                  onChange={(event) => props.setPassword(event.target.value)}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="register-confirm-password">Confirm Password *</label>
                <input
                  id="register-confirm-password"
                  className={inputClass}
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={props.confirmPassword}
                  onChange={(event) => props.setConfirmPassword(event.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-4 border-t border-emerald-100/15 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="submit"
                disabled={
                  props.loading ||
                  !props.otpSent ||
                  props.otp.length !== 6 ||
                  props.password.length < 8 ||
                  props.password !== props.confirmPassword
                }
                className="rounded-lg bg-emerald-600 px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {props.loading ? 'Creating account...' : 'Create Account'}
              </button>
              <p className="text-sm text-slate-300">
                Already registered?{' '}
                <button
                  type="button"
                  onClick={props.onSwitchToLogin}
                  className="font-semibold text-emerald-200 hover:underline"
                >
                  Sign in
                </button>
              </p>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
