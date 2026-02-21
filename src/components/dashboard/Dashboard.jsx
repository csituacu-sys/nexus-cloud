import { useMemo } from 'react';
import { Users, Activity, TrendingUp, AlertTriangle, CheckCircle2, Clock, ArrowUpRight } from 'lucide-react';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useAuth } from '../../contexts/AuthContext';
import { useTenant } from '../../contexts/TenantContext';
import { RANKS } from '../../lib/permissions';
import { PRIORITIES } from '../../lib/constants';
import Avatar from '../ui/Avatar';

const CHART_COLORS = ['#3b82f6', '#8b5cf6', '#06b6d4', '#f59e0b', '#ef4444', '#22c55e', '#ec4899', '#6366f1'];
const PRIORITY_COLORS = { low: '#3b82f6', medium: '#f59e0b', high: '#ef4444', critical: '#991b1b' };

export default function Dashboard() {
    const { user } = useAuth();
    const { tenant, tasks, members, columns, activities, can } = useTenant();

    const totalTasks = tasks.length;
    const overdueTasks = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== columns[columns.length - 1]?.id).length;
    const completedColumn = columns[columns.length - 1];
    const completedCount = completedColumn ? tasks.filter((t) => t.status === completedColumn.id).length : 0;
    const completionRate = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

    const columnData = useMemo(() =>
        columns.map((col, i) => ({
            name: col.title,
            value: tasks.filter((t) => t.status === col.id).length,
            color: CHART_COLORS[i % CHART_COLORS.length],
        })).filter((d) => d.value > 0),
        [columns, tasks]
    );

    const priorityData = useMemo(() =>
        Object.entries(PRIORITIES).map(([key, val]) => ({
            name: val.label,
            count: tasks.filter((t) => t.priority === key).length,
            fill: PRIORITY_COLORS[key] || '#6b7280',
        })).filter((d) => d.count > 0),
        [tasks]
    );

    const workloadData = useMemo(() =>
        members.map((m) => ({
            name: m.name?.split(' ')[0] || '?',
            tasks: tasks.filter((t) => t.assignee === m.id).length,
        })).filter((d) => d.tasks > 0).sort((a, b) => b.tasks - a.tasks).slice(0, 8),
        [members, tasks]
    );

    const CustomTooltip = ({ active, payload }) => {
        if (!active || !payload?.length) return null;
        return (
            <div className="bg-white dark:bg-[#111111] px-3 py-2 rounded-xl shadow-lg border border-gray-200 dark:border-[#1a1a1a] text-sm">
                <p className="font-medium dark:text-white">{payload[0].name || payload[0].payload?.name}: <span className="text-blue-600">{payload[0].value}</span></p>
            </div>
        );
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto animate-fade-in pb-10">
            {/* Welcome + Invite */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold dark:text-white">
                        Olá, {user?.name?.split(' ')[0]} 👋
                    </h2>
                    <p className="text-gray-500 text-sm mt-0.5">{tenant?.name || 'Dashboard'}</p>
                </div>
                {can('member_invite') && (
                    <div className="card px-4 py-3 flex items-center gap-3">
                        <span className="text-xs text-gray-400 font-medium">Código de Convite</span>
                        <span className="text-lg font-mono font-bold text-blue-600 tracking-widest">{tenant?.inviteCode || '---'}</span>
                    </div>
                )}
            </div>

            {/* Stats cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="Total" value={totalTasks} icon={<TrendingUp size={18} />} color="text-blue-600 bg-blue-50 dark:bg-blue-900/20" />
                <StatCard label="Concluídas" value={`${completedCount}`} sub={`${completionRate}%`} icon={<CheckCircle2 size={18} />} color="text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20" />
                <StatCard label="Atrasadas" value={overdueTasks} icon={<AlertTriangle size={18} />} color="text-red-500 bg-red-50 dark:bg-red-900/20" />
                <StatCard label="Membros" value={members.length} icon={<Users size={18} />} color="text-violet-600 bg-violet-50 dark:bg-violet-900/20" />
            </div>

            {/* Charts row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Pie chart */}
                <div className="card p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-semibold dark:text-white text-sm">Tarefas por Coluna</h3>
                        <ArrowUpRight size={16} className="text-gray-400" />
                    </div>
                    {columnData.length > 0 ? (
                        <ResponsiveContainer width="100%" height={240}>
                            <PieChart>
                                <Pie data={columnData} cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={3} dataKey="value" strokeWidth={0}>
                                    {columnData.map((entry, index) => (
                                        <Cell key={index} fill={entry.color} />
                                    ))}
                                </Pie>
                                <Tooltip content={<CustomTooltip />} />
                            </PieChart>
                        </ResponsiveContainer>
                    ) : (
                        <p className="text-gray-400 text-sm text-center py-10">Sem tarefas ainda</p>
                    )}
                    {/* Legend */}
                    <div className="flex flex-wrap gap-3 mt-2">
                        {columnData.map((d, i) => (
                            <div key={i} className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                                <div className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }} />
                                {d.name}: {d.value}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Bar chart */}
                <div className="card p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-semibold dark:text-white text-sm">Prioridades</h3>
                        <ArrowUpRight size={16} className="text-gray-400" />
                    </div>
                    {priorityData.length > 0 ? (
                        <ResponsiveContainer width="100%" height={240}>
                            <BarChart data={priorityData} barSize={36}>
                                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                                <Tooltip content={<CustomTooltip />} />
                                <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                                    {priorityData.map((entry, index) => (
                                        <Cell key={index} fill={entry.fill} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <p className="text-gray-400 text-sm text-center py-10">Sem prioridades</p>
                    )}
                </div>
            </div>

            {/* Bottom row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Workload */}
                <div className="card p-6">
                    <h3 className="font-semibold dark:text-white mb-4 text-sm flex items-center gap-2">
                        <Clock size={16} className="text-amber-500" />
                        Carga de Trabalho
                    </h3>
                    {workloadData.length > 0 ? (
                        <ResponsiveContainer width="100%" height={200}>
                            <BarChart data={workloadData} layout="vertical" barSize={12}>
                                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                                <YAxis dataKey="name" type="category" width={60} tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                                <Tooltip content={<CustomTooltip />} />
                                <Bar dataKey="tasks" fill="#3b82f6" radius={[0, 8, 8, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <p className="text-gray-400 text-sm text-center py-10">Sem atribuições</p>
                    )}
                </div>

                {/* Team */}
                <div className="card p-6">
                    <h3 className="font-semibold dark:text-white mb-4 flex items-center gap-2 text-sm">
                        <Users size={16} className="text-blue-500" />
                        Equipe ({members.length})
                    </h3>
                    <div className="space-y-3 max-h-52 overflow-y-auto">
                        {members.map((m) => (
                            <div key={m.id} className="flex justify-between items-center text-sm dark:text-gray-300">
                                <span className="flex items-center gap-2.5">
                                    <Avatar src={m.photoURL} name={m.name} size="xs" />
                                    <span className="truncate max-w-[90px]">{m.name}</span>
                                    <span className="text-[10px] px-1.5 py-0.5 rounded-md font-semibold" style={{ backgroundColor: (RANKS[m.rank]?.color || '#6b7280') + '15', color: RANKS[m.rank]?.color || '#6b7280' }}>{RANKS[m.rank]?.icon} {RANKS[m.rank]?.label}</span>
                                </span>
                                <span className="font-mono text-xs text-gray-400">{tasks.filter((t) => t.assignee === m.id).length}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Activities */}
                <div className="card p-6 max-h-80 overflow-y-auto">
                    <h3 className="font-semibold dark:text-white mb-4 flex items-center gap-2 text-sm">
                        <Activity size={16} className="text-emerald-500" />
                        Atividades
                    </h3>
                    <div className="space-y-3 text-sm text-gray-600 dark:text-gray-400">
                        {activities.length === 0 && <p className="text-gray-400 text-center">Nenhuma atividade.</p>}
                        {activities.map((a) => (
                            <div key={a.id} className="flex items-start gap-2.5">
                                <span className="w-1.5 h-1.5 mt-2 rounded-full bg-blue-500 flex-shrink-0" />
                                <span>
                                    <span className="font-medium text-gray-700 dark:text-gray-300">{a.user}</span> {a.text}
                                    <span className="block text-[11px] text-gray-400 mt-0.5">
                                        {new Date(a.time).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}

function StatCard({ label, value, sub, icon, color }) {
    return (
        <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-gray-400 font-medium uppercase tracking-wide">{label}</span>
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${color}`}>
                    {icon}
                </div>
            </div>
            <div className="flex items-end gap-1.5">
                <span className="text-2xl font-bold dark:text-white">{value}</span>
                {sub && <span className="text-sm font-medium text-gray-400 mb-0.5">{sub}</span>}
            </div>
        </div>
    );
}
