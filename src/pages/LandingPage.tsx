import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, Globe, Mic, Gavel, Bot, Wrench, CheckCircle2, Sprout } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ALL_LANGUAGES } from '../translations';
import { CropVisual } from '../components/CropVisual';
import type { Product, EquipmentProduct } from '../types';

export function LandingPage() {
  const { user, language, setLanguage, t } = useAuth();
  const navigate = useNavigate();
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [equipmentPreview, setEquipmentPreview] = useState<EquipmentProduct[]>([]);

  useEffect(() => {
    fetch('/api/products?status=open')
      .then((r) => r.json())
      .then((d) => setLiveProducts((d.products || []).slice(0, 3)))
      .catch(() => {});

    fetch('/api/equipment?sponsoredOnly=true')
      .then((r) => r.json())
      .then((d) => setEquipmentPreview((d.equipment || []).slice(0, 2)))
      .catch(() => {});
  }, []);

  const dashboardRoute =
    user?.role === 'farmer' ? '/farmer' : user?.role === 'buyer' ? '/buyer' : user?.role === 'admin' ? '/admin' : '/auth';

  const flagship = liveProducts[0];

  return (
    <div className="min-h-screen bg-[#F5F8F5] text-slate-900">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link to="/" className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 flex items-center gap-2">
            <Sprout className="w-5 h-5 text-emerald-700 shrink-0" />
            <span>{t('brand')}</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <Link to="/marketplace" className="hover:text-emerald-800 hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              {t('navMarketplace')}
            </Link>
            <Link to="/bidding/1" className="hover:text-emerald-800 hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              {t('navBidding')}
            </Link>
            <Link to="/agribot" className="hover:text-emerald-800 hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              {t('navAgriBot')}
            </Link>
            <Link to="/analytics" className="hover:text-emerald-800 hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              {t('navAnalytics')}
            </Link>
            <Link to="/equipment" className="hover:text-emerald-800 hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              {t('navEquipment')}
            </Link>
          </nav>

          <div className="shrink-0">
            <Link
              to={dashboardRoute}
              className="inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {user ? t('navDashboard') : t('navSignIn')}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-[1280px] mx-auto px-6 pt-10 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-between py-2"
          >
            <div>
              <p className="text-xs font-semibold text-emerald-800 mb-3">
                {t('heroKicker')}
              </p>
              <h1
                className="font-display font-bold text-slate-900 tracking-tight leading-[1.08] max-w-2xl"
                style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.45rem)', textWrap: 'balance' }}
              >
                {t('heroTitle')}
              </h1>
              <p className="mt-5 text-base text-slate-600 leading-relaxed max-w-xl">
                {t('heroSubtitle')}
              </p>
            </div>

            <div className="mt-8 space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/marketplace"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-all hover:-translate-y-0.5 whitespace-nowrap"
                >
                  <span>{t('heroPrimaryCta')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/auth?mode=register&role=farmer"
                  className="inline-flex items-center px-5 py-3 text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  {t('heroSecondaryCta')}
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-200/80">
                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <Globe className="w-3.5 h-3.5 text-emerald-700" />
                  <span>22 Scheduled Indian Languages:</span>
                </div>
                <select
                  aria-label="Choose platform language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="text-xs font-medium bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-slate-800"
                >
                  {ALL_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.native} — {l.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <div className="relative h-full min-h-[340px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-900">
              <img
                src="/src/assets/images/hero_karnataka_farm_1796023524355.jpg"
                alt="Farmers harvesting fresh tomatoes in Shivamogga, Karnataka"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              {/* Measured Contrast Scrim for Overlaid Auction Snapshot */}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent flex flex-col justify-end p-6">
                {flagship ? (
                  <div
                    onClick={() => navigate(`/bidding/${flagship.id}`)}
                    className="cursor-pointer bg-white/95 backdrop-blur rounded-xl p-4 border border-white/60 flex items-center justify-between gap-4 hover:bg-white transition-colors"
                  >
                    <div>
                      <p className="text-[11px] font-semibold text-emerald-800">
                        Featured Live Auction · {flagship.district}
                      </p>
                      <p className="font-display text-base font-bold text-slate-900">
                        {flagship.quantity_kg} kg {flagship.crop_name} ({flagship.variety})
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] text-slate-500">Highest Bid</p>
                      <p className="font-mono text-lg font-bold text-emerald-700 tabular-nums">
                        ₹{(flagship.current_highest_bid || flagship.min_price_per_kg).toFixed(2)}/kg
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs font-medium text-white/90">
                    Shivamogga & Western Ghats Agricultural Belt · Direct Farmgate Exchange
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        </div>

        {/* Full-Width 4-Column Proof Strip */}
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4 bg-[#0F291E] text-white rounded-2xl p-6">
          <div>
            <p className="text-xs text-emerald-200/80">Farmer Registration Fee</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">₹0</p>
            <p className="text-xs text-emerald-300 mt-0.5">Zero commission or listing charge</p>
          </div>
          <div>
            <p className="text-xs text-emerald-200/80">Scheduled Indian Languages</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">22 + EN</p>
            <p className="text-xs text-emerald-100/80 mt-0.5">Voice input & speech playback</p>
          </div>
          <div>
            <p className="text-xs text-emerald-200/80">Bidding Settlement Engine</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">Real-Time</p>
            <p className="text-xs text-emerald-100/80 mt-0.5">WebSockets + prepaid wallet escrow</p>
          </div>
          <div>
            <p className="text-xs text-emerald-200/80">Price Intelligence Model</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">Random Forest</p>
            <p className="text-xs text-emerald-100/80 mt-0.5">Trained on regional APMC history</p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-[1280px] mx-auto px-6 py-12 border-t border-slate-200/80">
        <div className="max-w-2xl mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {t('howItWorksTitle')}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Designed for low-friction farmgate trading across Shivamogga and Karnataka mandis.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              num: '01. Free Crop Listing',
              desc: 'Farmers list harvest quantity, grade, and minimum acceptable price in seconds with zero platform fee.',
            },
            {
              num: '02. Live Buyer Competition',
              desc: 'Verified retail chains and wholesale traders compete on the same lot with real-time WebSocket bids.',
            },
            {
              num: '03. Instant Wallet Settlement',
              desc: 'When the farmer accepts the highest bid, the lot closes automatically, buyer wallet settles, and a PDF receipt is issued.',
            },
            {
              num: '04. Loyalty & AI Advisory',
              desc: 'Farmers earn reward points redeemable for tools and irrigation kits, plus 22-language voice advisory from AgriBot.',
            },
          ].map((step) => (
            <div key={step.num} className="bg-white border border-slate-200 rounded-xl p-5 hover:border-emerald-700/60 transition-colors">
              <h3 className="font-display text-base font-bold text-slate-900">{step.num}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Live Marketplace Preview */}
      <section className="max-w-[1280px] mx-auto px-6 py-12 border-t border-slate-200/80">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Active Farm Lots Open for Live Bidding
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Real listings stored in SQLite and open for multi-buyer competitive bidding.
            </p>
          </div>
          <Link
            to="/marketplace"
            className="text-sm font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>Explore full marketplace</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {liveProducts.map((item) => (
            <div
              key={item.id}
              onClick={() => navigate(`/bidding/${item.id}`)}
              className="group bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-emerald-700 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col"
            >
              <CropVisual imageUrl={item.primary_image} title={item.crop_name} category={item.category} className="h-48 w-full" />
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-slate-500 flex items-center gap-1.5">
                    <span>{item.category}</span>
                    <span>·</span>
                    <span>{item.district}</span>
                    <span>·</span>
                    <span>{item.quality_grade}</span>
                  </div>
                  <h3 className="mt-1.5 font-display text-lg font-bold text-slate-900">
                    {item.crop_name} — {item.variety}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Farmer: {item.farmer_name} · {item.quantity_kg.toLocaleString('en-IN')} kg available
                  </p>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-slate-500">Current Highest Bid</p>
                    <p className="font-mono text-lg font-bold text-emerald-700 tabular-nums">
                      ₹{(item.current_highest_bid > 0 ? item.current_highest_bid : item.min_price_per_kg).toFixed(2)}/kg
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-xs font-semibold text-emerald-800 group-hover:bg-emerald-700 group-hover:text-white transition-colors">
                    <Gavel className="w-3.5 h-3.5" />
                    <span>Enter Auction</span>
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* AI Assistant & Equipment Split Preview */}
      <section className="max-w-[1280px] mx-auto px-6 py-12 border-t border-slate-200/80">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                <Bot className="w-4 h-4" />
                <span>Multilingual AI & Voice Advisory</span>
              </div>
              <h3 className="mt-2 font-display text-2xl font-bold text-slate-900">
                Ask AgriBot in Kannada, Hindi, English, or any of 22 Indian languages
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Grounded in your crop listings, active buyer bids, and historical APMC market data—works with Gemini AI or the built-in local rules engine.
              </p>

              <div className="mt-5 bg-[#F5F8F5] border border-slate-200 rounded-xl p-4 space-y-3 text-sm">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Sample Farmer Voice Query</p>
                  <p className="text-slate-900 font-medium mt-0.5">
                    "I have 500 kg of tomatoes. Where can I get a better price?"
                  </p>
                </div>
                <div className="pt-2 border-t border-slate-200">
                  <p className="text-xs font-semibold text-emerald-800">AgriBot Recommendation (DB + ML)</p>
                  <p className="text-slate-700 mt-0.5">
                    Compares net revenue across Bengaluru Yeshwanthpur APMC, Mysuru Bandipalya, and Shivamogga APMC after subtracting transport costs.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-4">
              <Link
                to="/agribot"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Open AgriBot Voice Assistant</span>
              </Link>
              <Link to="/analytics" className="text-xs font-semibold text-slate-700 hover:text-emerald-800">
                View ML Price Forecast →
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                <Wrench className="w-4 h-4" />
                <span>Equipment Marketplace & Loyalty Redemption</span>
              </div>
              <h3 className="mt-2 font-display text-2xl font-bold text-slate-900">
                Redeem farmer reward points on drip irrigation, sprayers, and machinery
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Farmers earn loyalty points on registration, listing accuracy, and completed sales. Offers below are clearly labeled simulated demonstration discounts.
              </p>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {equipmentPreview.map((eq) => (
                  <div key={eq.id} className="group border border-slate-200 rounded-xl overflow-hidden bg-[#F5F8F5]">
                    <CropVisual imageUrl={eq.image_url} title={eq.name} category={eq.category} className="h-32 w-full" />
                    <div className="p-3.5">
                      <p className="text-xs font-semibold text-slate-900 line-clamp-1">{eq.name}</p>
                      <p className="font-mono text-sm font-bold text-emerald-700 mt-1 tabular-nums">
                        ₹{Math.round(eq.price * (1 - eq.discount_percent / 100)).toLocaleString('en-IN')}
                        <span className="text-[11px] font-normal text-slate-500 line-through ml-1.5">
                          ₹{eq.price.toLocaleString('en-IN')}
                        </span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6">
              <Link
                to="/equipment"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                <span>Browse Equipment Store</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Demonstration Testimonials */}
      <section className="max-w-[1280px] mx-auto px-6 py-12 border-t border-slate-200/80">
        <div className="mb-6">
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Academic Demonstration Scenarios
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Clearly identified local demonstration personas modeling Shivamogga & Karnataka farmgate workflows.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              name: 'Ramesh Gowda (Demo Farmer)',
              org: 'Holehonnur, Shivamogga · Malnad Rythu FPO',
              quote:
                'Listed 500 kg of Hybrid Nati tomatoes at ₹28/kg minimum. Two verified buyers competed in real time up to ₹34/kg, settling instantly via prepaid wallet with +250 reward points.',
            },
            {
              name: 'Priya Nair (Demo Buyer)',
              org: 'Malnad Agro Exports, Shivamogga',
              quote:
                'Direct farmgate bidding eliminated three intermediary markups. Prepaid escrow checkout produced an instant PDF receipt for our APMC dispatch records.',
            },
            {
              name: 'Dr. Ananya Rao (Demo Admin)',
              org: 'JNN College of Engineering, Shivamogga',
              quote:
                'Full oversight across farmer KYC verification, live WebSocket bid rooms, Random Forest market predictions, and configurable reward rules.',
            },
          ].map((tItem) => (
            <div key={tItem.name} className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Demonstration Persona</span>
              </div>
              <p className="mt-3 text-sm text-slate-700 leading-relaxed">"{tItem.quote}"</p>
              <div className="mt-4 pt-3 border-t border-slate-100">
                <p className="text-sm font-semibold text-slate-900">{tItem.name}</p>
                <p className="text-xs text-slate-500">{tItem.org}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 mt-8">
        <div className="max-w-[1280px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <p className="font-display font-semibold text-slate-900">AgriConnect AI</p>
            <p className="mt-0.5">Academic Project Prototype · JNN College of Engineering, Shivamogga, Karnataka</p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/marketplace" className="hover:text-slate-900">Marketplace</Link>
            <Link to="/analytics" className="hover:text-slate-900">Market Intelligence</Link>
            <Link to="/agribot" className="hover:text-slate-900">AgriBot</Link>
            <Link to="/auth" className="hover:text-slate-900">Demo Accounts</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
