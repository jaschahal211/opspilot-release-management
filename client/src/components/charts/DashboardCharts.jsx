import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const DEPLOY_COLORS = {
  Successful: '#10b981',
  Failed: '#f43f5e',
  'In Progress': '#0ea5e9',
  Pending: '#94a3b8',
  'Rolled Back': '#f97316',
};

const SEVERITY_COLORS = {
  Critical: '#e11d48',
  High: '#f97316',
  Medium: '#f59e0b',
  Low: '#64748b',
};

const RELEASE_COLORS = ['#94a3b8', '#3b82f6', '#f59e0b', '#10b981', '#6366f1', '#f43f5e', '#f97316'];

const EmptyChart = ({ label = 'No data available yet' }) => (
  <div className="flex h-64 items-center justify-center text-sm text-slate-400">{label}</div>
);

export const DeploymentTrendChart = ({ data = [] }) => {
  if (!data.length) return <EmptyChart label="Record deployments to view trends over time." />;
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="successGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="failGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: '#64748b' }}
            tickFormatter={(d) => d.slice(5)}
            axisLine={false}
            tickLine={false}
          />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{
              borderRadius: '10px',
              borderColor: '#e2e8f0',
              fontSize: '12px',
              boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Area
            type="monotone"
            dataKey="successful"
            name="Successful"
            stroke="#10b981"
            strokeWidth={2}
            fill="url(#successGrad)"
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="failed"
            name="Failed"
            stroke="#f43f5e"
            strokeWidth={2}
            fill="url(#failGrad)"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export const DeploymentStatusPieChart = ({ data = [] }) => {
  const filtered = data.filter((d) => d.value > 0);
  if (!filtered.length) return <EmptyChart label="No deployment status data yet." />;
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={filtered}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="48%"
            innerRadius={52}
            outerRadius={82}
            paddingAngle={3}
            isAnimationActive={false}
          >
            {filtered.map((entry) => (
              <Cell key={entry.name} fill={DEPLOY_COLORS[entry.name] || '#64748b'} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{ borderRadius: '10px', borderColor: '#e2e8f0', fontSize: '12px' }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};

export const IncidentSeverityBarChart = ({ data = [] }) => {
  const hasAny = data.some((d) => d.count > 0);
  if (!hasAny) return <EmptyChart label="No incidents recorded yet." />;
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ borderRadius: '10px', borderColor: '#e2e8f0', fontSize: '12px' }} />
          <Bar dataKey="count" name="Incidents" radius={[6, 6, 0, 0]} maxBarSize={48} isAnimationActive={false}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={SEVERITY_COLORS[entry.name] || '#64748b'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export const ReleaseStatusBarChart = ({ data = [] }) => {
  const hasAny = data.some((d) => d.count > 0);
  if (!hasAny) return <EmptyChart label="No releases recorded yet." />;
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 20, left: 20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
          <YAxis
            type="category"
            dataKey="name"
            width={118}
            tick={{ fontSize: 11, fill: '#475569' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip contentStyle={{ borderRadius: '10px', borderColor: '#e2e8f0', fontSize: '12px' }} />
          <Bar dataKey="count" name="Releases" radius={[0, 6, 6, 0]} maxBarSize={22} isAnimationActive={false}>
            {data.map((entry, idx) => (
              <Cell key={entry.name} fill={RELEASE_COLORS[idx % RELEASE_COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export const EnvironmentBarChart = ({ data = [] }) => {
  if (!data.length) return <EmptyChart label="No environment breakdown available." />;
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey="environment" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ borderRadius: '10px', borderColor: '#e2e8f0', fontSize: '12px' }} />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="successful" name="Successful" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={42} isAnimationActive={false} />
          <Bar dataKey="failed" name="Failed" fill="#f43f5e" radius={[6, 6, 0, 0]} maxBarSize={42} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
