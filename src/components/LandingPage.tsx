import {useEffect, useState} from 'react';
import {ArrowRight, Clock, MapPin, QrCode, ShieldCheck, Truck, Utensils, BarChart3} from 'lucide-react';
import {apiRequest} from '../api';
import {FoodImage} from './FoodImage';
import {formatExpiryCountdown} from './StatusLabel';
import type {UserRole} from '../types';

interface PublicImpactResponse {
  totals: {
    total_donations: number;
    meals_delivered: number;
    co2_saved_kg: number;
    total_meals_pledged: number;
    active_listings: number;
  };
  partnerCounts: {
    donors: number;
    ngos: number;
    volunteers: number;
  };
  featured: Array<{
    id: string;
    food_name: string;
    category: string;
    quantity: number;
    unit: string;
    estimated_meals: number;
    image_url: string;
    expires_at: string;
    pickup_location: string;
    city: string;
    pickup_window: string;
    status: string;
    donor_organization: string;
  }>;
}

interface LandingPageProps {
  onNavigateAuth: (mode: 'login' | 'register', preselectRole?: UserRole) => void;
}

export function LandingPage({onNavigateAuth}: LandingPageProps) {
  const [impact, setImpact] = useState<PublicImpactResponse | null>(null);

  useEffect(() => {
    apiRequest<PublicImpactResponse>('/api/public/impact')
      .then(setImpact)
      .catch(() => {});
  }, []);

  const mealsRescued = impact?.totals.meals_delivered ?? 625;
  const co2Avoided = impact?.totals.co2_saved_kg ?? 376;
  const activeListings = impact?.totals.active_listings ?? 4;
  const totalPartners =
    (impact?.partnerCounts.donors ?? 2) +
    (impact?.partnerCounts.ngos ?? 1) +
    (impact?.partnerCounts.volunteers ?? 1);

  return (
    <div className="min-h-screen bg-[#F8FAF9] text-[#0F241B]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-[#F8FAF9]/95 backdrop-blur-sm border-b border-[#E2EAE4]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-[#0A2E1F] whitespace-nowrap shrink-0"
          >
            SurplusM Go
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#3D574B]">
            <a href="#platform" className="hover:text-[#0A2E1F] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Platform
            </a>
            <a href="#live-surplus" className="hover:text-[#0A2E1F] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Live Surplus
            </a>
            <a href="#roles" className="hover:text-[#0A2E1F] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Roles
            </a>
            <a href="#impact" className="hover:text-[#0A2E1F] hover:underline underline-offset-4 whitespace-nowrap shrink-0">
              Impact
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onNavigateAuth('login')}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0A2E1F] hover:bg-[#144732] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-6 pt-12 pb-10 lg:pt-16 lg:pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between py-2">
              <div className="space-y-6">
                <p className="text-sm font-semibold text-[#15803D]">
                  Turning Food Surplus into Community Support
                </p>
                <h1 className="font-display text-[clamp(2.25rem,4vw,3.75rem)] font-bold leading-[1.08] tracking-tight text-[#0A2E1F] text-balance">
                  Rescue surplus food before it goes to waste.
                </h1>
                <p className="text-base lg:text-lg text-[#415C50] leading-relaxed max-w-xl">
                  SurplusM Go connects restaurants, bakeries, and grocers with verified NGOs, volunteer couriers, and neighborhood recipients through real-time expiry alerts, QR-verified pickups, and measurable environmental reporting.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigateAuth('register')}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Join the Network</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <a
                    href="#live-surplus"
                    className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-semibold text-[#0A2E1F] hover:text-[#15803D] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Browse Live Listings</span>
                  </a>
                </div>
              </div>

              <div className="pt-8 mt-8 border-t border-[#DCE5DF] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#526B5F]">
                <span>Role-Based Workspaces</span>
                <span aria-hidden="true">·</span>
                <span>QR Handoff Verification</span>
                <span aria-hidden="true">·</span>
                <span>Automated Expiry Alerts</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[320px] lg:min-h-[440px] rounded-xl overflow-hidden border border-[#DCE5DF] bg-[#E8F0EB]">
                <FoodImage
                  src="/src/assets/images/hero_surplus_redistribution_1796258129232.jpg"
                  alt="Volunteers and bakers sorting fresh surplus bread and organic produce for community distribution"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 4-Column Live Impact Strip below Hero */}
          <div
            id="impact"
            className="mt-10 grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#DCE5DF] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#E6EDE8]"
          >
            <div className="p-6">
              <p className="text-xs font-medium text-[#526B5F]">Verified Meals Delivered</p>
              <p className="font-display text-3xl font-bold text-[#0A2E1F] tabular-nums mt-1.5">
                {mealsRescued.toLocaleString()}
              </p>
              <p className="text-xs text-[#15803D] mt-1">Confirmed across completed pickups</p>
            </div>
            <div className="p-6">
              <p className="text-xs font-medium text-[#526B5F]">CO₂ Emissions Prevented</p>
              <p className="font-display text-3xl font-bold text-[#0A2E1F] tabular-nums mt-1.5">
                {co2Avoided.toLocaleString()} kg
              </p>
              <p className="text-xs text-[#526B5F] mt-1">Diverted from landfill waste</p>
            </div>
            <div className="p-6">
              <p className="text-xs font-medium text-[#526B5F]">Available Surplus Lots</p>
              <p className="font-display text-3xl font-bold text-[#0A2E1F] tabular-nums mt-1.5">
                {activeListings}
              </p>
              <p className="text-xs text-[#526B5F] mt-1">Ready for NGO & local pickup</p>
            </div>
            <div className="p-6">
              <p className="text-xs font-medium text-[#526B5F]">Active Network Partners</p>
              <p className="font-display text-3xl font-bold text-[#0A2E1F] tabular-nums mt-1.5">
                {totalPartners}
              </p>
              <p className="text-xs text-[#526B5F] mt-1">Donors, NGOs & rescue couriers</p>
            </div>
          </div>
        </section>

        {/* Platform Capabilities Asymmetric Bento */}
        <section id="platform" className="max-w-7xl mx-auto px-6 py-16 border-t border-[#E2EAE4]">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#0A2E1F] text-balance">
              Coordinated surplus logistics from kitchen pass to community table.
            </h2>
            <p className="text-base text-[#415C50] mt-3">
              Every participant operates in a dedicated workspace synced to a shared real-time inventory pipeline.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 bg-white border border-[#DCE5DF] rounded-xl p-7 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-xl font-semibold text-[#0A2E1F]">
                    01. Real-Time Expiry & Location Matching
                  </h3>
                  <p className="text-sm text-[#415C50] mt-2 leading-relaxed max-w-xl">
                    Donors log preparation times, expiry windows, and pickup coordinates in seconds. Listings expiring within four hours trigger automatic priority alerts to nearby charities and recipients sorted by distance.
                  </p>
                </div>
                <Clock className="w-6 h-6 text-[#15803D] shrink-0" aria-hidden="true" />
              </div>
              <div className="mt-6 pt-5 border-t border-[#E6EDE8] flex flex-wrap gap-6 text-xs font-medium text-[#3D574B]">
                <span>Haversine Proximity Filtering</span>
                <span aria-hidden="true">·</span>
                <span>Automated 4-Hour Urgency Flags</span>
                <span aria-hidden="true">·</span>
                <span>Category & Minimum Quantity Search</span>
              </div>
            </div>

            <div className="bg-[#0A2E1F] text-white rounded-xl p-7 flex flex-col justify-between">
              <div>
                <QrCode className="w-6 h-6 text-[#86EFAC] mb-4" aria-hidden="true" />
                <h3 className="font-display text-xl font-semibold">
                  02. QR Pickup Verification
                </h3>
                <p className="text-sm text-[#D1E3D8] mt-2 leading-relaxed">
                  Every approved request issues a unique QR handoff code. Volunteers verify chain-of-custody at pickup and log final delivery timestamps.
                </p>
              </div>
              <p className="text-xs font-mono text-[#86EFAC] mt-6 pt-4 border-t border-white/15">
                Audit-ready food safety handoff
              </p>
            </div>

            <div className="bg-white border border-[#DCE5DF] rounded-xl p-7">
              <Truck className="w-6 h-6 text-[#15803D] mb-4" aria-hidden="true" />
              <h3 className="font-display text-xl font-semibold text-[#0A2E1F]">
                03. Volunteer Dispatch
              </h3>
              <p className="text-sm text-[#415C50] mt-2 leading-relaxed">
                Approved requests enter the courier board immediately. Volunteers claim routes, view donor and NGO addresses, and confirm drop-offs.
              </p>
            </div>

            <div className="md:col-span-2 bg-white border border-[#DCE5DF] rounded-xl p-7 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-xl font-semibold text-[#0A2E1F]">
                    04. Measurable Waste Reduction & Impact Analytics
                  </h3>
                  <p className="text-sm text-[#415C50] mt-2 leading-relaxed max-w-xl">
                    Track rescued meals, kilograms diverted from landfill, and CO₂ emissions avoided across categories, donor partners, and weekly fulfillment trends.
                  </p>
                </div>
                <BarChart3 className="w-6 h-6 text-[#15803D] shrink-0" aria-hidden="true" />
              </div>
              <div className="mt-6 pt-5 border-t border-[#E6EDE8] flex flex-wrap gap-6 text-xs font-medium text-[#3D574B]">
                <span>Category Breakdown Reports</span>
                <span aria-hidden="true">·</span>
                <span>Donor Leaderboard Metrics</span>
                <span aria-hidden="true">·</span>
                <span>Admin Pipeline Oversight</span>
              </div>
            </div>
          </div>
        </section>

        {/* Live Surplus Preview */}
        <section id="live-surplus" className="max-w-7xl mx-auto px-6 py-16 border-t border-[#E2EAE4]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#0A2E1F]">
                Currently Available Surplus
              </h2>
              <p className="text-sm text-[#415C50] mt-2">
                Live food lots posted by verified donors and ready for immediate request.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateAuth('login')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#15803D] hover:text-[#166534] whitespace-nowrap shrink-0"
            >
              <span>Sign in to request food</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {(impact?.featured || []).map((item) => {
              const countdown = formatExpiryCountdown(item.expires_at);
              return (
                <article
                  key={item.id}
                  className="bg-white border border-[#DCE5DF] rounded-xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[4/3] bg-[#ECF4EF] overflow-hidden">
                      <FoodImage src={item.image_url} alt={item.food_name} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-5">
                      <div className="flex items-center gap-2 text-xs text-[#526B5F]">
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums font-medium text-[#0A2E1F]">
                          {item.quantity} {item.unit}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-semibold text-[#0A2E1F] mt-1.5 line-clamp-2">
                        {item.food_name}
                      </h3>
                      <p className="text-xs text-[#415C50] mt-1">{item.donor_organization}</p>

                      <div className="mt-4 pt-3 border-t border-[#E6EDE8] space-y-1.5 text-xs text-[#415C50]">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#15803D] shrink-0" aria-hidden="true" />
                          <span className="truncate">{item.pickup_location}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#15803D] shrink-0" aria-hidden="true" />
                          <span className={countdown.urgent ? 'font-semibold text-[#B45309]' : ''}>
                            {countdown.text} · {item.pickup_window}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-5">
                    <button
                      type="button"
                      onClick={() => onNavigateAuth('login')}
                      className="w-full py-2 px-4 text-xs font-semibold text-[#0A2E1F] bg-[#ECF4EF] hover:bg-[#DCEAE2] rounded-lg transition-colors"
                    >
                      Request Lot (~{item.estimated_meals} meals)
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Five Role Pathways */}
        <section id="roles" className="max-w-7xl mx-auto px-6 py-16 border-t border-[#E2EAE4]">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#0A2E1F]">
              Built for every link in the food rescue chain
            </h2>
            <p className="text-sm text-[#415C50] mt-2">
              Register your role to enter a tailored operational workspace, or test any role instantly from the sign-in screen.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                role: 'donor' as UserRole,
                title: 'Food Donors',
                subtitle: 'Restaurants, Bakeries, Hotels & Grocers',
                desc: 'Publish surplus items with photos, pickup windows, and expiry times. Approve NGO requests and track CO₂ saved.',
                Icon: Utensils,
              },
              {
                role: 'ngo' as UserRole,
                title: 'NGOs & Charities',
                subtitle: 'Food Banks & Relief Organizations',
                desc: 'Filter nearby donations by category, quantity, and urgency. Request lots and coordinate volunteer dispatch.',
                Icon: ShieldCheck,
              },
              {
                role: 'volunteer' as UserRole,
                title: 'Volunteers',
                subtitle: 'Rapid Rescue Couriers',
                desc: 'Accept approved pickup routes, verify handoffs with QR tokens, and log completed community deliveries.',
                Icon: Truck,
              },
              {
                role: 'recipient' as UserRole,
                title: 'Food Recipients',
                subtitle: 'Community Pantries & Individuals',
                desc: 'Discover nearby available food, submit requests, receive expiry alerts, and track pickup status.',
                Icon: MapPin,
              },
            ].map((card) => {
              const Icon = card.Icon;
              return (
                <div
                  key={card.role}
                  className="bg-white border border-[#DCE5DF] rounded-xl p-6 flex flex-col justify-between"
                >
                  <div>
                    <Icon className="w-5 h-5 text-[#15803D] mb-4" aria-hidden="true" />
                    <h3 className="font-display text-lg font-semibold text-[#0A2E1F]">{card.title}</h3>
                    <p className="text-xs font-medium text-[#526B5F] mt-0.5">{card.subtitle}</p>
                    <p className="text-sm text-[#415C50] mt-3 leading-relaxed">{card.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateAuth('register', card.role)}
                    className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D] hover:text-[#166534]"
                  >
                    <span>Register as {card.title.replace(/s$/, '')}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#DCE5DF] bg-white">
        <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="font-display text-lg font-bold text-[#0A2E1F]">SurplusM Go</p>
            <p className="text-xs text-[#526B5F] mt-1">Turning Food Surplus into Community Support.</p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-[#415C50]">
            <a href="#platform" className="hover:text-[#0A2E1F]">Platform</a>
            <a href="#live-surplus" className="hover:text-[#0A2E1F]">Live Surplus</a>
            <a href="#roles" className="hover:text-[#0A2E1F]">Roles</a>
            <button
              type="button"
              onClick={() => onNavigateAuth('login')}
              className="font-semibold text-[#15803D] hover:underline"
            >
              Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
