import {useEffect, useState} from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {apiRequest} from '../api';
import type {AnalyticsData} from '../types';

interface AnalyticsViewProps {
  token: string;
}

const CHART_COLORS = ['#0A2E1F', '#15803D', '#22C55E', '#65A30D', '#B45309'];

export function AnalyticsView({token}: AnalyticsViewProps) {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    apiRequest<AnalyticsData>('/api/analytics', {token})
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="h-28 bg-white border border-[#DCE5DF] rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-80 bg-white border border-[#DCE5DF] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 bg-white border border-[#FECACA] rounded-xl text-sm text-[#991B1B]">
        {error || 'Unable to load analytics data.'}
      </div>
    );
  }

  const fulfillmentRate =
    data.summary.total_donations > 0
      ? Math.round((data.summary.delivered_count / data.summary.total_donations) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0A2E1F]">
          Impact & Waste Reduction Analytics
        </h2>
        <p className="text-sm text-[#4B6358] mt-1">
          Live surplus rescue volume, environmental impact, and category distribution across SurplusM Go.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">Verified Meals Rescued</p>
          <p className="font-display text-3xl font-bold text-[#0A2E1F] tabular-nums mt-1.5">
            {data.summary.meals_saved.toLocaleString()}
          </p>
          <p className="text-xs text-[#15803D] mt-1 tabular-nums">
            {data.summary.total_meals_pledged.toLocaleString()} total meals pledged
          </p>
        </div>

        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">CO₂ Emissions Avoided</p>
          <p className="font-display text-3xl font-bold text-[#0A2E1F] tabular-nums mt-1.5">
            {data.summary.co2_saved_kg.toLocaleString()} kg
          </p>
          <p className="text-xs text-[#526B5F] mt-1 tabular-nums">
            {data.summary.total_co2_potential_kg.toLocaleString()} kg total potential
          </p>
        </div>

        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">Active Pipeline Lots</p>
          <p className="font-display text-3xl font-bold text-[#0A2E1F] tabular-nums mt-1.5">
            {data.summary.available_count + data.summary.active_pipeline_count}
          </p>
          <p className="text-xs text-[#526B5F] mt-1 tabular-nums">
            {data.summary.available_count} available · {data.summary.active_pipeline_count} in progress
          </p>
        </div>

        <div className="bg-white border border-[#DCE5DF] rounded-xl p-5">
          <p className="text-xs font-medium text-[#526B5F]">Completion Rate</p>
          <p className="font-display text-3xl font-bold text-[#0A2E1F] tabular-nums mt-1.5">
            {fulfillmentRate}%
          </p>
          <p className="text-xs text-[#526B5F] mt-1 tabular-nums">
            {data.summary.delivered_count} of {data.summary.total_donations} total lots delivered
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#DCE5DF] rounded-xl p-6">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-[#0A2E1F]">
              Meals Rescued & CO₂ Saved Over Time
            </h3>
            <p className="text-xs text-[#526B5F]">Daily donation volume by creation date</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.dailyRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6EDE8" />
                <XAxis dataKey="day" tick={{fontSize: 11, fill: '#4B6358'}} />
                <YAxis tick={{fontSize: 11, fill: '#4B6358'}} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #DCE5DF',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="meals"
                  name="Meals"
                  stroke="#15803D"
                  fill="#DCFCE7"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="co2_kg"
                  name="CO₂ Saved (kg)"
                  stroke="#0A2E1F"
                  fill="#E2ECE6"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#DCE5DF] rounded-xl p-6">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-[#0A2E1F]">
              Meals by Food Category
            </h3>
            <p className="text-xs text-[#526B5F]">Distribution across surplus categories</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.byCategory} layout="vertical" margin={{left: 16}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6EDE8" />
                <XAxis type="number" tick={{fontSize: 11, fill: '#4B6358'}} />
                <YAxis
                  dataKey="category"
                  type="category"
                  width={120}
                  tick={{fontSize: 11, fill: '#0F241B'}}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #DCE5DF',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="meals" name="Estimated Meals" fill="#15803D" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Pipeline Status Pie + Top Donors */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-[#DCE5DF] rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-[#0A2E1F] mb-1">
            Donation Lifecycle Breakdown
          </h3>
          <p className="text-xs text-[#526B5F] mb-4">Current status of all platform listings</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.byStatus}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {data.byStatus.map((entry, idx) => (
                    <Cell key={entry.status} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[#4B6358] mt-2">
            {data.byStatus.map((s, idx) => (
              <div key={s.status} className="flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-xs inline-block"
                  style={{backgroundColor: CHART_COLORS[idx % CHART_COLORS.length]}}
                />
                <span className="capitalize">{s.status.replace(/_/g, ' ')}:</span>
                <span className="font-mono font-semibold text-[#0A2E1F] tabular-nums">{s.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#DCE5DF] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E6EDE8]">
            <h3 className="font-display text-base font-semibold text-[#0A2E1F]">
              Leading Community Food Donors
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E6EDE8] bg-[#F8FAF9] text-xs font-semibold text-[#526B5F]">
                  <th className="py-3 px-5">Organization</th>
                  <th className="py-3 px-5">Contact</th>
                  <th className="py-3 px-5 text-right">Donations</th>
                  <th className="py-3 px-5 text-right">Meals</th>
                  <th className="py-3 px-5 text-right">CO₂ Saved</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EDE8] text-sm">
                {data.topDonors.map((d) => (
                  <tr key={d.organization + d.name} className="hover:bg-[#F8FAF9]">
                    <td className="py-3 px-5 font-semibold text-[#0A2E1F]">{d.organization || d.name}</td>
                    <td className="py-3 px-5 text-[#4B6358]">{d.name}</td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums">{d.donations}</td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums font-semibold text-[#15803D]">
                      {d.meals.toLocaleString()}
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums">{d.co2_kg} kg</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
