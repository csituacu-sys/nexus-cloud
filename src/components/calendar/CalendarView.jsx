import { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';
import { useTenant } from '../../contexts/TenantContext';
import { PRIORITIES } from '../../lib/constants';

const DAYS_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTHS_PT = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

export default function CalendarView({ onOpenTask }) {
    const { tasks, columns, members } = useTenant();
    const [currentDate, setCurrentDate] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState(null);

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    // Calendar grid
    const calendarDays = useMemo(() => {
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const daysInPrevMonth = new Date(year, month, 0).getDate();

        const days = [];

        // Previous month padding
        for (let i = firstDay - 1; i >= 0; i--) {
            days.push({ day: daysInPrevMonth - i, currentMonth: false, date: new Date(year, month - 1, daysInPrevMonth - i) });
        }

        // Current month
        for (let i = 1; i <= daysInMonth; i++) {
            days.push({ day: i, currentMonth: true, date: new Date(year, month, i) });
        }

        // Next month padding
        const remaining = 42 - days.length;
        for (let i = 1; i <= remaining; i++) {
            days.push({ day: i, currentMonth: false, date: new Date(year, month + 1, i) });
        }

        return days;
    }, [year, month]);

    // Tasks by date
    const tasksByDate = useMemo(() => {
        const map = {};
        tasks.forEach((t) => {
            if (!t.dueDate) return;
            const dateKey = new Date(t.dueDate).toDateString();
            if (!map[dateKey]) map[dateKey] = [];
            map[dateKey].push(t);
        });
        return map;
    }, [tasks]);

    const today = new Date().toDateString();

    const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
    const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
    const goToday = () => setCurrentDate(new Date());

    const selectedTasks = selectedDate ? (tasksByDate[selectedDate.toDateString()] || []) : [];

    return (
        <div className="h-full flex flex-col lg:flex-row gap-4 animate-fade-in">
            {/* Calendar grid */}
            <div className="flex-1 bg-white dark:bg-[#0a0a0a] rounded-xl shadow-sm border border-gray-200 dark:border-[#1a1a1a] flex flex-col overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-[#1a1a1a]">
                    <div className="flex items-center gap-3">
                        <button onClick={prevMonth} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition text-gray-600 dark:text-gray-400">
                            <ChevronLeft size={18} />
                        </button>
                        <h3 className="font-bold text-lg dark:text-white min-w-[180px] text-center">
                            {MONTHS_PT[month]} {year}
                        </h3>
                        <button onClick={nextMonth} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition text-gray-600 dark:text-gray-400">
                            <ChevronRight size={18} />
                        </button>
                    </div>
                    <button onClick={goToday} className="text-sm text-blue-600 dark:text-blue-400 font-medium hover:underline">
                        Hoje
                    </button>
                </div>

                {/* Days header */}
                <div className="grid grid-cols-7 border-b border-gray-200 dark:border-[#1a1a1a]">
                    {DAYS_PT.map((d) => (
                        <div key={d} className="text-center text-xs font-bold text-gray-400 uppercase py-3">
                            {d}
                        </div>
                    ))}
                </div>

                {/* Calendar body */}
                <div className="grid grid-cols-7 flex-1">
                    {calendarDays.map((d, i) => {
                        const dateStr = d.date.toDateString();
                        const dayTasks = tasksByDate[dateStr] || [];
                        const isToday = dateStr === today;
                        const isSelected = selectedDate && dateStr === selectedDate.toDateString();
                        const hasOverdue = dayTasks.some((t) => {
                            const lastCol = columns[columns.length - 1];
                            return t.status !== lastCol?.id && new Date(t.dueDate) < new Date();
                        });

                        return (
                            <button
                                key={i}
                                onClick={() => setSelectedDate(d.date)}
                                className={`relative min-h-[60px] lg:min-h-[80px] p-1 border-b border-r border-gray-100 dark:border-gray-800 transition-colors text-left ${!d.currentMonth ? 'bg-gray-50 dark:bg-gray-950/50' : 'hover:bg-blue-50 dark:hover:bg-blue-900/10'
                                    } ${isSelected ? 'bg-blue-50 dark:bg-blue-900/20 ring-2 ring-blue-500 ring-inset' : ''}`}
                            >
                                <span className={`text-xs font-bold ${!d.currentMonth ? 'text-gray-300 dark:text-gray-600' :
                                        isToday ? 'w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center' :
                                            'text-gray-700 dark:text-gray-300'
                                    }`}>
                                    {d.day}
                                </span>

                                {/* Task dots */}
                                {dayTasks.length > 0 && (
                                    <div className="mt-1 space-y-0.5">
                                        {dayTasks.slice(0, 3).map((t) => (
                                            <div
                                                key={t.id}
                                                className={`text-[9px] leading-tight truncate px-1 py-0.5 rounded ${PRIORITIES[t.priority]?.color || 'bg-gray-100 text-gray-500'
                                                    }`}
                                                title={t.title}
                                            >
                                                {t.title}
                                            </div>
                                        ))}
                                        {dayTasks.length > 3 && (
                                            <div className="text-[9px] text-gray-400 px-1">+{dayTasks.length - 3}</div>
                                        )}
                                    </div>
                                )}

                                {hasOverdue && (
                                    <div className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" title="Atrasada" />
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Selected date sidebar */}
            <div className="w-full lg:w-80 bg-white dark:bg-[#0a0a0a] rounded-xl shadow-sm border border-gray-200 dark:border-[#1a1a1a] p-4 flex flex-col">
                <h3 className="font-bold dark:text-white mb-4 flex items-center gap-2 text-sm">
                    <CalendarIcon size={16} className="text-blue-500" />
                    {selectedDate
                        ? selectedDate.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
                        : 'Selecione um dia'
                    }
                </h3>

                <div className="flex-1 overflow-y-auto space-y-2">
                    {!selectedDate && (
                        <p className="text-sm text-gray-400 text-center mt-8">Clique em um dia no calendário para ver as tarefas</p>
                    )}
                    {selectedDate && selectedTasks.length === 0 && (
                        <p className="text-sm text-gray-400 text-center mt-8">Nenhuma tarefa com prazo neste dia</p>
                    )}
                    {selectedTasks.map((t) => {
                        const col = columns.find((c) => c.id === t.status);
                        const assignee = members.find((m) => m.id === t.assignee);
                        return (
                            <button
                                key={t.id}
                                onClick={() => onOpenTask?.(t)}
                                className="w-full text-left p-3 rounded-lg border border-gray-200 dark:border-[#1a1a1a] hover:bg-gray-50 dark:hover:bg-gray-800 transition"
                            >
                                <div className="font-medium text-sm dark:text-white truncate">{t.title}</div>
                                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                    {t.priority && (
                                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${PRIORITIES[t.priority]?.color || ''}`}>
                                            {PRIORITIES[t.priority]?.label || t.priority}
                                        </span>
                                    )}
                                    {col && (
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-[#141414] text-gray-600 dark:text-gray-300">
                                            {col.title}
                                        </span>
                                    )}
                                    {assignee && (
                                        <span className="text-[10px] text-gray-400">
                                            → {assignee.name?.split(' ')[0]}
                                        </span>
                                    )}
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* Summary */}
                {selectedDate && (
                    <div className="mt-3 pt-3 border-t border-gray-200 dark:border-[#1a1a1a] text-xs text-gray-400">
                        {selectedTasks.length} tarefa(s) com prazo
                    </div>
                )}
            </div>
        </div>
    );
}
