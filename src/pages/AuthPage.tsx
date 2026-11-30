import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, UserCheck, Sprout, Building2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ALL_LANGUAGES } from '../translations';

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'login';
  const initialRole = searchParams.get('role') === 'buyer' ? 'buyer' : 'farmer';

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [regRole, setRegRole] = useState<'farmer' | 'buyer'>(initialRole);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [location, setLocation] = useState('');
  const [district, setDistrict] = useState('Shivamogga');
  const [preferredLang, setPreferredLang] = useState('kn');
  const [farmSize, setFarmSize] = useState('4.5');
  const [primaryCrops, setPrimaryCrops] = useState('Tomato, Paddy Rice');
  const [companyName, setCompanyName] = useState('');
  const [businessType, setBusinessType] = useState('Wholesale Trader');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { login, register } = useAuth();
  const navigate = useNavigate();

  const routeAfterAuth = (role: string) => {
    if (role === 'farmer') navigate('/farmer');
    else if (role === 'buyer') navigate('/buyer');
    else navigate('/admin');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const user = await login(email, password);
        routeAfterAuth(user.role);
      } else {
        const user = await register({
          name,
          email,
          password,
          role: regRole,
          mobile,
          location,
          district,
          preferred_language: preferredLang,
          farm_size_acres: Number(farmSize),
          primary_crops: primaryCrops,
          company_name: companyName,
          business_type: businessType,
        });
        routeAfterAuth(user.role);
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSignIn = async (demoEmail: string) => {
    setError(null);
    setLoading(true);
    try {
      const user = await login(demoEmail, 'AgriDemo@2026');
      routeAfterAuth(user.role);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAF8] flex flex-col justify-center py-10 px-4">
      <div className="max-w-5xl w-full mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900">
            <ArrowLeft className="w-4 h-4" />
            <span>Back to AgriConnect AI</span>
          </Link>
          <span className="text-xs text-slate-500">JNNCE Shivamogga · Zero Farmer Registration Fee</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Auth Form */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
            <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-lg mb-6 w-fit">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Free Account
              </button>
            </div>

            {mode === 'register' && (
              <div className="mb-5">
                <label className="block text-xs font-semibold text-slate-700 mb-2">Account Role</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRegRole('farmer')}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      regRole === 'farmer'
                        ? 'border-emerald-700 bg-emerald-50/60'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-900">Farmer (Free Forever)</p>
                    <p className="text-xs text-slate-600 mt-0.5">List produce, accept live bids, earn rewards</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegRole('buyer')}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      regRole === 'buyer'
                        ? 'border-emerald-700 bg-emerald-50/60'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-900">Buyer / Trader</p>
                    <p className="text-xs text-slate-600 mt-0.5">Place live bids with prepaid sandbox wallet</p>
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Mahesh Gowda"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
                    <input
                      type="tel"
                      required
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="10-digit mobile"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              {mode === 'register' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Village / Market Location</label>
                      <input
                        type="text"
                        required
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="e.g., Holehonnur, Shivamogga"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">District</label>
                      <input
                        type="text"
                        required
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Preferred Language (22 Scheduled Indian Languages)
                    </label>
                    <select
                      value={preferredLang}
                      onChange={(e) => setPreferredLang(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {ALL_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.native} — {l.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {regRole === 'farmer' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Farm Size (Acres)</label>
                        <input
                          type="number"
                          step="0.5"
                          value={farmSize}
                          onChange={(e) => setFarmSize(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Primary Crops</label>
                        <input
                          type="text"
                          value={primaryCrops}
                          onChange={(e) => setPrimaryCrops(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Company / Mandi Name</label>
                        <input
                          type="text"
                          required
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          placeholder="e.g., Malnad Agro Exports"
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Business Type</label>
                        <select
                          value={businessType}
                          onChange={(e) => setBusinessType(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                        >
                          <option>Wholesale Trader</option>
                          <option>Supermarket Chain</option>
                          <option>Food Processor</option>
                          <option>Exporter</option>
                        </select>
                      </div>
                    </div>
                  )}
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign In to AgriConnect AI'
                  : regRole === 'farmer'
                  ? 'Register Free Farmer Account (+100 Reward Pts)'
                  : 'Register Buyer Account (₹50,000 Demo Wallet)'}
              </button>
            </form>
          </div>

          {/* Local Demonstration Quick Sign-In Panel */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Local Demonstration Accounts
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                One-click sign-in for evaluating live multi-buyer competitive bidding across tabs (Demo password:{' '}
                <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">AgriDemo@2026</code>).
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoSignIn('farmer@agriconnect.in')}
                className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-emerald-700 hover:bg-emerald-50/40 text-left transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <Sprout className="w-5 h-5 text-emerald-700 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Demo Farmer: Ramesh Gowda</p>
                    <p className="text-xs text-slate-500 font-mono">farmer@agriconnect.in · Shivamogga</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-emerald-700 shrink-0">Sign In →</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoSignIn('buyer@agriconnect.in')}
                className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-emerald-700 hover:bg-emerald-50/40 text-left transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <Building2 className="w-5 h-5 text-slate-700 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Demo Buyer 1: FreshBasket Retail</p>
                    <p className="text-xs text-slate-500 font-mono">buyer@agriconnect.in · Wallet ₹3.5L</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-emerald-700 shrink-0">Sign In →</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoSignIn('buyer2@agriconnect.in')}
                className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-emerald-700 hover:bg-emerald-50/40 text-left transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <UserCheck className="w-5 h-5 text-slate-700 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Demo Buyer 2: Malnad Agro Exports</p>
                    <p className="text-xs text-slate-500 font-mono">buyer2@agriconnect.in · Wallet ₹3.2L</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-emerald-700 shrink-0">Sign In →</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handleDemoSignIn('admin@agriconnect.in')}
                className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-emerald-700 hover:bg-emerald-50/40 text-left transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-slate-700 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Demo Admin: Dr. Ananya Rao</p>
                    <p className="text-xs text-slate-500 font-mono">admin@agriconnect.in · Platform Oversight</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-emerald-700 shrink-0">Sign In →</span>
              </button>
            </div>

            <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
              Tip: Open two browser tabs—sign in as <strong>Buyer 1</strong> in Tab 1 and <strong>Buyer 2</strong> in Tab 2—to demonstrate real-time competitive WebSocket bidding on the 500 kg Tomato lot!
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
