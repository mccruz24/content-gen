import React, { useState } from 'react';
import { AppState } from '../types';
import { ChevronLeft, ChevronRight, Plus, Calendar as CalendarIcon } from 'lucide-react';

export const Calendar: React.FC<{ state: AppState }> = ({ state }) => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];

    const today = new Date();
    const [currentMonth, setCurrentMonth] = useState(today.getMonth());
    const [currentYear, setCurrentYear] = useState(today.getFullYear());
    const [showMonthPicker, setShowMonthPicker] = useState(false);

    // Get first day of month and number of days
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

    // Calculate total cells needed (always show 6 weeks = 42 days for consistency)
    const totalCells = 42;

    const goToPrevMonth = () => {
        if (currentMonth === 0) {
            setCurrentMonth(11);
            setCurrentYear(currentYear - 1);
        } else {
            setCurrentMonth(currentMonth - 1);
        }
    };

    const goToNextMonth = () => {
        if (currentMonth === 11) {
            setCurrentMonth(0);
            setCurrentYear(currentYear + 1);
        } else {
            setCurrentMonth(currentMonth + 1);
        }
    };

    const goToToday = () => {
        setCurrentMonth(today.getMonth());
        setCurrentYear(today.getFullYear());
        setShowMonthPicker(false);
    };

    const selectMonth = (monthIndex: number) => {
        setCurrentMonth(monthIndex);
        setShowMonthPicker(false);
    };

    const selectYear = (year: number) => {
        setCurrentYear(year);
    };

    // Generate year options (5 years before and after current year)
    const yearOptions = Array.from({ length: 11 }, (_, i) => today.getFullYear() - 5 + i);

    return (
        <div className="space-y-6 animate-fade-in pb-10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Content Calendar</h1>
                    <p className="text-gray-500 mt-1 text-sm">Plan and schedule your upcoming content.</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={goToToday}
                        className="px-3 py-1.5 text-xs font-medium text-emerald-600 bg-emerald-50 rounded-lg border border-emerald-200 hover:bg-emerald-100 transition-colors"
                    >
                        Today
                    </button>
                    <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-gray-200 shadow-sm">
                        <button
                            onClick={goToPrevMonth}
                            className="p-1.5 hover:bg-gray-50 rounded-md text-gray-500 hover:text-gray-900 transition-colors"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                        <div className="relative">
                            <button
                                onClick={() => setShowMonthPicker(!showMonthPicker)}
                                className="text-sm font-semibold text-gray-700 px-3 py-1 min-w-[140px] text-center hover:bg-gray-50 rounded-md transition-colors flex items-center justify-center gap-2"
                            >
                                {months[currentMonth]} {currentYear}
                                <CalendarIcon className="w-3 h-3 text-gray-400" />
                            </button>

                            {/* Month/Year Picker Dropdown */}
                            {showMonthPicker && (
                                <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 bg-white rounded-xl shadow-lg border border-gray-200 p-4 z-50 min-w-[280px]">
                                    {/* Year Selector */}
                                    <div className="mb-3">
                                        <label className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2 block">Year</label>
                                        <select
                                            value={currentYear}
                                            onChange={(e) => selectYear(Number(e.target.value))}
                                            className="w-full px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-sm"
                                        >
                                            {yearOptions.map(year => (
                                                <option key={year} value={year}>{year}</option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Month Grid */}
                                    <label className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2 block">Month</label>
                                    <div className="grid grid-cols-3 gap-2">
                                        {months.map((month, index) => (
                                            <button
                                                key={month}
                                                onClick={() => selectMonth(index)}
                                                className={`px-2 py-2 text-xs font-medium rounded-lg transition-all ${
                                                    index === currentMonth
                                                        ? 'bg-emerald-600 text-white'
                                                        : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
                                                } ${
                                                    index === today.getMonth() && currentYear === today.getFullYear()
                                                        ? 'ring-2 ring-emerald-200'
                                                        : ''
                                                }`}
                                            >
                                                {month.slice(0, 3)}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                        <button
                            onClick={goToNextMonth}
                            className="p-1.5 hover:bg-gray-50 rounded-md text-gray-500 hover:text-gray-900 transition-colors"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Click outside to close month picker */}
            {showMonthPicker && (
                <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowMonthPicker(false)}
                />
            )}

            <div className="glass-panel p-6">
                <div className="grid grid-cols-7 mb-4">
                    {days.map(d => (
                        <div key={d} className="text-center text-xs font-semibold text-gray-400 uppercase tracking-wider py-2">{d}</div>
                    ))}
                </div>
                <div className="grid grid-cols-7 auto-rows-fr bg-gray-100/50 gap-px border border-gray-200 rounded-xl overflow-hidden shadow-sm">
                    {Array.from({ length: totalCells }).map((_, i) => {
                        let date: number;
                        let isCurrentMonth = true;
                        let cellMonth = currentMonth;
                        let cellYear = currentYear;

                        if (i < firstDayOfMonth) {
                            // Previous month's days
                            date = daysInPrevMonth - firstDayOfMonth + i + 1;
                            isCurrentMonth = false;
                            cellMonth = currentMonth === 0 ? 11 : currentMonth - 1;
                            cellYear = currentMonth === 0 ? currentYear - 1 : currentYear;
                        } else if (i >= firstDayOfMonth + daysInMonth) {
                            // Next month's days
                            date = i - firstDayOfMonth - daysInMonth + 1;
                            isCurrentMonth = false;
                            cellMonth = currentMonth === 11 ? 0 : currentMonth + 1;
                            cellYear = currentMonth === 11 ? currentYear + 1 : currentYear;
                        } else {
                            // Current month's days
                            date = i - firstDayOfMonth + 1;
                        }

                        const cellDate = new Date(cellYear, cellMonth, date);

                        const dayPosts = state.posts.filter(p => {
                            if (!p.scheduledDate) return false;
                            const d = new Date(p.scheduledDate);
                            return d.getDate() === date && d.getMonth() === cellMonth && d.getFullYear() === cellYear;
                        });

                        const isToday = date === today.getDate() &&
                            cellMonth === today.getMonth() &&
                            cellYear === today.getFullYear();

                        return (
                            <div
                                key={i}
                                className={`min-h-[120px] bg-white p-2 transition-colors hover:bg-gray-50/80 group flex flex-col gap-1 ${
                                    !isCurrentMonth ? 'bg-gray-50/50' : ''
                                }`}
                            >
                                <div className="flex justify-between items-start">
                                    <span className={`
                                        text-sm font-semibold w-7 h-7 flex items-center justify-center rounded-full transition-all
                                        ${isToday ? 'bg-emerald-600 text-white shadow-sm' : ''}
                                        ${!isCurrentMonth ? 'text-gray-300' : 'text-gray-700 group-hover:bg-gray-100'}
                                    `}>
                                        {date}
                                    </span>
                                    {isToday && <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wide">Today</span>}
                                </div>

                                <div className="flex-1 flex flex-col gap-1 overflow-y-auto custom-scrollbar">
                                    {dayPosts.map(post => (
                                        <div key={post.id} className="bg-emerald-50/50 border border-emerald-100/50 p-1.5 rounded-lg hover:border-emerald-200 hover:shadow-sm transition-all cursor-pointer flex gap-2 items-center group/card">
                                            <div className="w-6 h-6 rounded-md bg-gray-200 flex-shrink-0 overflow-hidden">
                                                <img src={post.imageUrl} className="w-full h-full object-cover" alt="" />
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-[9px] font-semibold text-emerald-900 truncate">{post.caption.slice(0, 15)}...</p>
                                                <p className="text-[8px] text-emerald-600/80">{post.format}</p>
                                            </div>
                                        </div>
                                    ))}
                                    {dayPosts.length === 0 && isCurrentMonth && (
                                        <button className="mt-auto opacity-0 group-hover:opacity-100 transition-opacity w-full py-1 rounded-md border border-dashed border-gray-200 hover:border-emerald-300 hover:bg-emerald-50 text-gray-300 hover:text-emerald-600 flex items-center justify-center">
                                            <Plus className="w-3 h-3" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};
