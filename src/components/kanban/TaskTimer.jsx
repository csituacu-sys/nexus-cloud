import { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, Square, Clock, RotateCcw } from 'lucide-react';

/**
 * TaskTimer — A real-time timer for tracking time spent on a task.
 * Props:
 *   - spent: number (hours already spent)
 *   - onTimeUpdate: (newSpentHours: number) => void
 *   - disabled: boolean
 */
export default function TaskTimer({ spent = 0, onTimeUpdate, disabled = false }) {
    const [isRunning, setIsRunning] = useState(false);
    const [elapsedSeconds, setElapsedSeconds] = useState(0);
    const intervalRef = useRef(null);
    const startTimeRef = useRef(null);

    // Convert existing spent hours to display
    const totalSeconds = Math.round(spent * 3600) + elapsedSeconds;

    useEffect(() => {
        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
        };
    }, []);

    const startTimer = useCallback(() => {
        if (isRunning || disabled) return;
        setIsRunning(true);
        startTimeRef.current = Date.now();
        intervalRef.current = setInterval(() => {
            const diff = Math.floor((Date.now() - startTimeRef.current) / 1000);
            setElapsedSeconds(diff);
        }, 1000);
    }, [isRunning, disabled]);

    const pauseTimer = useCallback(() => {
        if (!isRunning) return;
        clearInterval(intervalRef.current);
        intervalRef.current = null;
        setIsRunning(false);

        // Commit elapsed time to spent hours
        const newSpent = spent + (elapsedSeconds / 3600);
        setElapsedSeconds(0);
        onTimeUpdate?.(Math.round(newSpent * 100) / 100);
    }, [isRunning, spent, elapsedSeconds, onTimeUpdate]);

    const stopTimer = useCallback(() => {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
        setIsRunning(false);

        // Commit all elapsed time
        const newSpent = spent + (elapsedSeconds / 3600);
        setElapsedSeconds(0);
        onTimeUpdate?.(Math.round(newSpent * 100) / 100);
    }, [spent, elapsedSeconds, onTimeUpdate]);

    const resetTimer = useCallback(() => {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
        setIsRunning(false);
        setElapsedSeconds(0);
        onTimeUpdate?.(0);
    }, [onTimeUpdate]);

    const formatTime = (secs) => {
        const h = Math.floor(secs / 3600);
        const m = Math.floor((secs % 3600) / 60);
        const s = secs % 60;
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    return (
        <div className="bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-800 dark:to-gray-900 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-2 mb-3">
                <Clock size={14} className="text-blue-500" />
                <span className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Timer</span>
                {isRunning && (
                    <span className="ml-auto flex items-center gap-1">
                        <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                        <span className="text-[10px] text-red-500 font-bold uppercase">Gravando</span>
                    </span>
                )}
            </div>

            {/* Timer display */}
            <div className="text-center mb-3">
                <div className={`text-3xl font-mono font-bold tracking-wider ${isRunning ? 'text-blue-600 dark:text-blue-400' : 'text-gray-800 dark:text-gray-200'} transition-colors`}>
                    {formatTime(totalSeconds)}
                </div>
                <div className="text-[10px] text-gray-400 mt-1">
                    {spent > 0 ? `${spent.toFixed(2)}h registradas` : 'Nenhum tempo registrado'}
                    {elapsedSeconds > 0 && ` + ${formatTime(elapsedSeconds)} na sessão`}
                </div>
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center gap-2">
                {!isRunning ? (
                    <button
                        onClick={startTimer}
                        disabled={disabled}
                        className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition shadow-md shadow-blue-500/20 disabled:opacity-50"
                    >
                        <Play size={12} fill="white" />
                        Iniciar
                    </button>
                ) : (
                    <>
                        <button
                            onClick={pauseTimer}
                            className="flex items-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold transition"
                        >
                            <Pause size={12} />
                            Pausar
                        </button>
                        <button
                            onClick={stopTimer}
                            className="flex items-center gap-1.5 px-3 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg text-xs font-bold transition"
                        >
                            <Square size={12} fill="white" />
                            Parar
                        </button>
                    </>
                )}
                {spent > 0 && !isRunning && (
                    <button
                        onClick={resetTimer}
                        disabled={disabled}
                        className="flex items-center gap-1.5 px-3 py-2 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-300 rounded-lg text-xs font-medium transition disabled:opacity-50"
                        title="Resetar tempo"
                    >
                        <RotateCcw size={12} />
                    </button>
                )}
            </div>
        </div>
    );
}
