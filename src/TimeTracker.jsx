import React, { useState, useEffect, useRef, useCallback } from "react";
import { ChevronLeft, ChevronRight, Plus, X, BarChart3, CalendarDays } from "lucide-react";
import { supabase } from "./supabaseClient";

const CATEGORIES = [
  { id: "현재수익", color: "#2F6B4F" },
  { id: "미래자산", color: "#2F6690" },
  { id: "관계투자", color: "#A6486B" },
  { id: "지속성투자", color: "#1E8A8A" },
  { id: "일상유지", color: "#6B6B6B" },
  { id: "시간누수", color: "#B23A2E" },
];

const SLOT_COUNT = 48; // 30분 x 48 = 24시간

function pad(n) {
  return String(n).padStart(2, "0");
}

function slotLabel(i) {
  const h = Math.floor(i / 2);
  const m = i % 2 === 0 ? "00" : "30";
  return `${pad(h)}:${m}`;
}

function toDateStr(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getWeekStart(d) {
  const dt = new Date(d);
  const day = dt.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diff);
  dt.setHours(0, 0, 0, 0);
  return dt;
}

function addDays(d, n) {
  const dt = new Date(d);
  dt.setDate(dt.getDate() + n);
  return dt;
}

function emptySlots() {
  return Array.from({ length: SLOT_COUNT }, () => ({ activity: "", category: "" }));
}

function formatWeekRange(weekStart) {
  const end = addDays(weekStart, 6);
  const f = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
  return `${f(weekStart)} ~ ${f(end)}`;
}

export default function TimeTracker({ userId }) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [slots, setSlots] = useState(emptySlots());
  const [habitChecks, setHabitChecks] = useState({});
  const [habits, setHabits] = useState([]);
  const [weekGoals, setWeekGoals] = useState(["", "", ""]);
  const [newHabitName, setNewHabitName] = useState("");
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("day");
  const [weekStats, setWeekStats] = useState(null);
  const [weekStatsLoading, setWeekStatsLoading] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const dateStr = toDateStr(currentDate);
  const weekStart = getWeekStart(currentDate);
  const weekStartStr = toDateStr(weekStart);

  const loadedRef = useRef(false);
  const habitsLoadedRef = useRef(false);

  // 습관 목록 로드 (사용자당 1행)
  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("time_tracker_habits")
        .select("habits")
        .eq("user_id", userId)
        .maybeSingle();
      if (!error && data) setHabits(data.habits || []);
      habitsLoadedRef.current = true;
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // 날짜 변경 시 하루 데이터 + 주간 목표 로드
  useEffect(() => {
    let active = true;
    setLoading(true);
    loadedRef.current = false;
    (async () => {
      const [dayRes, weekRes] = await Promise.all([
        supabase
          .from("time_tracker_days")
          .select("slots, habit_checks")
          .eq("user_id", userId)
          .eq("date", dateStr)
          .maybeSingle(),
        supabase
          .from("time_tracker_weeks")
          .select("goals")
          .eq("user_id", userId)
          .eq("week_start", weekStartStr)
          .maybeSingle(),
      ]);
      if (!active) return;
      setSlots(dayRes.data?.slots?.length === SLOT_COUNT ? dayRes.data.slots : emptySlots());
      setHabitChecks(dayRes.data?.habit_checks || {});
      setWeekGoals(Array.isArray(weekRes.data?.goals) ? weekRes.data.goals : ["", "", ""]);
      setLoading(false);
      loadedRef.current = true;
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateStr, userId]);

  // 하루 데이터 저장 (디바운스)
  const dayTimer = useRef(null);
  useEffect(() => {
    if (!loadedRef.current) return;
    if (dayTimer.current) clearTimeout(dayTimer.current);
    dayTimer.current = setTimeout(async () => {
      const { error } = await supabase.from("time_tracker_days").upsert(
        { user_id: userId, date: dateStr, slots, habit_checks: habitChecks },
        { onConflict: "user_id,date" }
      );
      setSaveError(!!error);
    }, 500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots, habitChecks]);

  // 주간 목표 저장
  const weekTimer = useRef(null);
  useEffect(() => {
    if (!loadedRef.current) return;
    if (weekTimer.current) clearTimeout(weekTimer.current);
    weekTimer.current = setTimeout(async () => {
      const { error } = await supabase.from("time_tracker_weeks").upsert(
        { user_id: userId, week_start: weekStartStr, goals: weekGoals },
        { onConflict: "user_id,week_start" }
      );
      setSaveError(!!error);
    }, 500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekGoals]);

  // 습관 목록 저장
  const habitsTimer = useRef(null);
  useEffect(() => {
    if (!habitsLoadedRef.current) return;
    if (habitsTimer.current) clearTimeout(habitsTimer.current);
    habitsTimer.current = setTimeout(async () => {
      const { error } = await supabase
        .from("time_tracker_habits")
        .upsert({ user_id: userId, habits }, { onConflict: "user_id" });
      setSaveError(!!error);
    }, 500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [habits]);

  const updateSlot = (idx, field, value) => {
    setSlots((prev) => {
      const next = prev.slice();
      next[idx] = { ...next[idx], [field]: value };
      return next;
    });
  };

  const toggleHabit = (habitId) => {
    setHabitChecks((prev) => ({ ...prev, [habitId]: !prev[habitId] }));
  };

  const addHabit = () => {
    const name = newHabitName.trim();
    if (!name) return;
    setHabits((prev) => [...prev, { id: `${Date.now()}`, name }]);
    setNewHabitName("");
  };

  const removeHabit = (id) => {
    setHabits((prev) => prev.filter((h) => h.id !== id));
  };

  const achievedCount = habits.filter((h) => habitChecks[h.id]).length;
  const achievementPct = habits.length ? Math.round((achievedCount / habits.length) * 100) : 0;

  const categoryMinutes = (slotArr) => {
    const map = {};
    CATEGORIES.forEach((c) => (map[c.id] = 0));
    slotArr.forEach((s) => {
      if (s.category && map[s.category] !== undefined) map[s.category] += 30;
    });
    return map;
  };

  const dayCategoryMinutes = categoryMinutes(slots);
  const trackedSlots = slots.filter((s) => s.category).length;

  const loadWeekStats = useCallback(async () => {
    setWeekStatsLoading(true);
    const weekEndStr = toDateStr(addDays(weekStart, 6));
    const { data, error } = await supabase
      .from("time_tracker_days")
      .select("date, slots, habit_checks")
      .eq("user_id", userId)
      .gte("date", weekStartStr)
      .lte("date", weekEndStr);

    const totals = {};
    CATEGORIES.forEach((c) => (totals[c.id] = 0));
    let totalTracked = 0;
    let habitSum = 0;
    let habitDaysCounted = 0;

    if (!error && data) {
      data.forEach((row) => {
        (row.slots || []).forEach((s) => {
          if (s.category && totals[s.category] !== undefined) {
            totals[s.category] += 30;
            totalTracked += 30;
          }
        });
        if (habits.length) {
          const checked = habits.filter((h) => row.habit_checks?.[h.id]).length;
          habitSum += checked / habits.length;
          habitDaysCounted += 1;
        }
      });
    }

    setWeekStats({
      totals,
      totalTrackedMinutes: totalTracked,
      avgAchievement: habitDaysCounted ? Math.round((habitSum / habitDaysCounted) * 100) : null,
    });
    setWeekStatsLoading(false);
  }, [weekStart, weekStartStr, habits, userId]);

  useEffect(() => {
    if (view === "week") loadWeekStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, weekStartStr]);

  const maxCatMinutes = weekStats ? Math.max(1, ...Object.values(weekStats.totals)) : 1;

  return (
    <div className="min-h-screen bg-gray-50 pb-10">
      <div className="max-w-md mx-auto px-3 pt-4">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-lg font-bold text-gray-800">타임트래커</h1>
          <div className="flex gap-1">
            <button
              onClick={() => setView("day")}
              className={`px-3 py-1 text-xs rounded-full border ${
                view === "day" ? "bg-gray-800 text-white border-gray-800" : "bg-white text-gray-600 border-gray-300"
              }`}
            >
              일별
            </button>
            <button
              onClick={() => setView("week")}
              className={`px-3 py-1 text-xs rounded-full border flex items-center gap-1 ${
                view === "week" ? "bg-gray-800 text-white border-gray-800" : "bg-white text-gray-600 border-gray-300"
              }`}
            >
              <BarChart3 size={12} /> 주간통계
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between bg-white rounded-xl border border-gray-200 px-3 py-2 mb-3">
          <button onClick={() => setCurrentDate((d) => addDays(d, -1))} className="p-1 text-gray-500">
            <ChevronLeft size={18} />
          </button>
          <div className="flex items-center gap-2 text-sm font-medium text-gray-800">
            <CalendarDays size={14} className="text-gray-400" />
            {dateStr} ({["일", "월", "화", "수", "목", "금", "토"][currentDate.getDay()]})
          </div>
          <button onClick={() => setCurrentDate((d) => addDays(d, 1))} className="p-1 text-gray-500">
            <ChevronRight size={18} />
          </button>
        </div>
        {dateStr !== toDateStr(new Date()) && (
          <button onClick={() => setCurrentDate(new Date())} className="text-xs text-blue-600 mb-3 underline">
            오늘로 이동
          </button>
        )}

        {saveError && (
          <div className="text-xs text-red-600 mb-2">저장에 실패했어요. 네트워크와 Supabase 설정을 확인해주세요.</div>
        )}

        {view === "day" ? (
          <>
            <div className="bg-white rounded-xl border border-gray-200 p-3 mb-3">
              <div className="text-xs font-semibold text-gray-500 mb-2">
                이번 주 목표 <span className="text-gray-400">({formatWeekRange(weekStart)})</span>
              </div>
              {weekGoals.map((g, i) => (
                <input
                  key={i}
                  value={g}
                  onChange={(e) => {
                    const next = weekGoals.slice();
                    next[i] = e.target.value;
                    setWeekGoals(next);
                  }}
                  placeholder={`목표 ${["①", "②", "③"][i]}`}
                  className="w-full text-sm border-b border-gray-100 py-1 mb-1 outline-none focus:border-gray-400"
                />
              ))}
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-3 mb-3">
              <div className="flex items-center justify-between mb-2">
                <div className="text-xs font-semibold text-gray-500">오늘의 습관</div>
                <div className="text-sm font-bold text-gray-800">
                  달성도 {achievementPct}%
                  <span className="text-gray-400 font-normal"> ({achievedCount}/{habits.length})</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 mb-2">
                {habits.map((h) => {
                  const checked = !!habitChecks[h.id];
                  return (
                    <div
                      key={h.id}
                      className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs border cursor-pointer ${
                        checked ? "bg-gray-800 text-white border-gray-800" : "bg-gray-50 text-gray-600 border-gray-300"
                      }`}
                      onClick={() => toggleHabit(h.id)}
                    >
                      {h.name}
                      <X
                        size={12}
                        className={checked ? "text-gray-300" : "text-gray-400"}
                        onClick={(e) => {
                          e.stopPropagation();
                          removeHabit(h.id);
                        }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-1">
                <input
                  value={newHabitName}
                  onChange={(e) => setNewHabitName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addHabit()}
                  placeholder="습관 추가 (예: 운동)"
                  className="flex-1 text-xs border border-gray-200 rounded-lg px-2 py-1 outline-none"
                />
                <button onClick={addHabit} className="bg-gray-800 text-white rounded-lg px-2">
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-3 mb-3">
              <div className="text-xs font-semibold text-gray-500 mb-2">
                오늘 기록 {(trackedSlots * 0.5).toFixed(1)}시간 / 24시간
              </div>
              <div className="space-y-1">
                {CATEGORIES.map((c) => {
                  const min = dayCategoryMinutes[c.id];
                  const pct = Math.min(100, (min / (24 * 60)) * 100);
                  return (
                    <div key={c.id} className="flex items-center gap-2">
                      <div className="w-16 text-xs text-gray-600 shrink-0">{c.id}</div>
                      <div className="flex-1 bg-gray-100 rounded h-2 overflow-hidden">
                        <div className="h-2" style={{ width: `${pct}%`, backgroundColor: c.color }} />
                      </div>
                      <div className="w-10 text-xs text-gray-500 text-right shrink-0">{(min / 60).toFixed(1)}h</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              {loading ? (
                <div className="p-6 text-center text-sm text-gray-400">불러오는 중...</div>
              ) : (
                slots.map((slot, idx) => {
                  const cat = CATEGORIES.find((c) => c.id === slot.category);
                  return (
                    <div
                      key={idx}
                      className="flex items-center gap-2 px-2 py-1 border-b border-gray-100 last:border-b-0"
                      style={{ borderLeft: cat ? `3px solid ${cat.color}` : "3px solid transparent" }}
                    >
                      <div className="w-11 text-xs text-gray-400 shrink-0">{slotLabel(idx)}</div>
                      <input
                        value={slot.activity}
                        onChange={(e) => updateSlot(idx, "activity", e.target.value)}
                        placeholder="활동"
                        className="flex-1 text-sm outline-none min-w-0 py-1"
                      />
                      <select
                        value={slot.category}
                        onChange={(e) => updateSlot(idx, "category", e.target.value)}
                        className="text-xs rounded px-1 py-1 border border-gray-200 shrink-0"
                        style={{ color: cat ? cat.color : "#9CA3AF" }}
                      >
                        <option value="">-</option>
                        {CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.id}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })
              )}
            </div>
          </>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 p-3">
            <div className="text-sm font-semibold text-gray-700 mb-3">{formatWeekRange(weekStart)} 주간 통계</div>
            {weekStatsLoading || !weekStats ? (
              <div className="text-center text-sm text-gray-400 py-6">불러오는 중...</div>
            ) : (
              <>
                <div className="text-xs text-gray-500 mb-3">
                  이번 주 기록된 시간: {(weekStats.totalTrackedMinutes / 60).toFixed(1)}h / 168h
                  {weekStats.avgAchievement !== null && <span> · 평균 습관 달성도 {weekStats.avgAchievement}%</span>}
                </div>
                <div className="space-y-2">
                  {CATEGORIES.map((c) => {
                    const min = weekStats.totals[c.id];
                    const pct = (min / maxCatMinutes) * 100;
                    return (
                      <div key={c.id} className="flex items-center gap-2">
                        <div className="w-16 text-xs text-gray-600 shrink-0">{c.id}</div>
                        <div className="flex-1 bg-gray-100 rounded h-3 overflow-hidden">
                          <div className="h-3" style={{ width: `${pct}%`, backgroundColor: c.color }} />
                        </div>
                        <div className="w-10 text-xs text-gray-500 text-right shrink-0">{(min / 60).toFixed(1)}h</div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
