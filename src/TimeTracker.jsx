import React, { useState, useEffect, useRef, useCallback } from "react";
import { ChevronLeft, ChevronRight, Plus, X, BarChart3, CalendarDays, StickyNote, Star } from "lucide-react";
import { supabase } from "./supabaseClient";

const CATEGORIES = [
  { id: "현재수익", color: "#2F6B4F" },
  { id: "미래자산", color: "#2F6690" },
  { id: "관계투자", color: "#A6486B" },
  { id: "지속성투자", color: "#1E8A8A" },
  { id: "일상유지", color: "#6B6B6B" },
  { id: "시간누수", color: "#B23A2E" },
];

// 04:00 ~ 23:30, 30분 단위 = 40칸
const START_HOUR = 4;
const SLOT_COUNT = 40;

function pad(n) {
  return String(n).padStart(2, "0");
}

function slotLabel(i) {
  const totalMin = START_HOUR * 60 + i * 30;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60 === 0 ? "00" : "30";
  return `${pad(h)}:${m}`;
}

// ── 한국시간(KST, UTC+9) 고정 ──
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
function nowKST() {
  const now = new Date();
  return new Date(now.getTime() + now.getTimezoneOffset() * 60 * 1000 + KST_OFFSET_MS);
}

function toDateStr(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// 주간 시작: 일요일 시작 ~ 토요일 끝
function getWeekStart(d) {
  const dt = new Date(d);
  const day = dt.getDay();
  dt.setDate(dt.getDate() - day);
  dt.setHours(0, 0, 0, 0);
  return dt;
}

function addDays(d, n) {
  const dt = new Date(d);
  dt.setDate(dt.getDate() + n);
  return dt;
}

function emptySlots() {
  return Array.from({ length: SLOT_COUNT }, () => ({ activity: "", category: "", note: "" }));
}

function formatWeekRange(weekStart) {
  const end = addDays(weekStart, 6);
  const f = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
  return `${f(weekStart)} ~ ${f(end)}`;
}

const WEEKDAY_KR = ["일", "월", "화", "수", "목", "금", "토"];

export default function TimeTracker({ userId }) {
  const [currentDate, setCurrentDate] = useState(nowKST());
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
  const [openNote, setOpenNote] = useState(null);

  // 하루 마무리 항목
  const [satisfaction, setSatisfaction] = useState(0);
  const [review, setReview] = useState("");
  const [feedback, setFeedback] = useState("");
  const [application, setApplication] = useState("");

  const dateStr = toDateStr(currentDate);
  const weekStart = getWeekStart(currentDate);
  const weekStartStr = toDateStr(weekStart);

  const loadedRef = useRef(false);
  const habitsLoadedRef = useRef(false);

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
  }, [userId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadedRef.current = false;
    setOpenNote(null);
    (async () => {
      const [dayRes, weekRes] = await Promise.all([
        supabase
          .from("time_tracker_days")
          .select("slots, habit_checks, satisfaction, review, feedback, application")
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
      let loadedSlots = emptySlots();
      if (dayRes.data?.slots?.length === SLOT_COUNT) {
        loadedSlots = dayRes.data.slots.map((s) => ({
          activity: s.activity || "",
          category: s.category || "",
          note: s.note || "",
        }));
      }
      setSlots(loadedSlots);
      setHabitChecks(dayRes.data?.habit_checks || {});
      setSatisfaction(dayRes.data?.satisfaction || 0);
      setReview(dayRes.data?.review || "");
      setFeedback(dayRes.data?.feedback || "");
      setApplication(dayRes.data?.application || "");
      setWeekGoals(Array.isArray(weekRes.data?.goals) ? weekRes.data.goals : ["", "", ""]);
      setLoading(false);
      loadedRef.current = true;
    })();
    return () => {
      active = false;
    };
  }, [dateStr, userId]);

  const dayTimer = useRef(null);
  useEffect(() => {
    if (!loadedRef.current) return;
    if (dayTimer.current) clearTimeout(dayTimer.current);
    dayTimer.current = setTimeout(async () => {
      const { error } = await supabase.from("time_tracker_days").upsert(
        {
          user_id: userId,
          date: dateStr,
          slots,
          habit_checks: habitChecks,
          satisfaction: satisfaction || null,
          review,
          feedback,
          application,
        },
        { onConflict: "user_id,date" }
      );
      setSaveError(!!error);
    }, 500);
  }, [slots, habitChecks, satisfaction, review, feedback, application]);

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
  }, [weekGoals]);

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
  }, [view, weekStartStr]);

  const maxCatMinutes = weekStats ? Math.max(1, ...Object.values(weekStats.totals)) : 1;
  const todayStr = toDateStr(nowKST());

  // ── 재사용 컴포넌트 ──
  const GoalsBlock = (
    <div className="bg-white rounded-xl border border-gray-200 p-3">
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
  );

  const HabitsBlock = (
    <div className="bg-white rounded-xl border border-gray-200 p-3">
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
  );

  const SummaryBlock = (
    <div className="bg-white rounded-xl border border-gray-200 p-3">
      <div className="text-xs font-semibold text-gray-500 mb-2">
        오늘 기록 {(trackedSlots * 0.5).toFixed(1)}시간 / 20시간
      </div>
      <div className="space-y-1">
        {CATEGORIES.map((c) => {
          const min = dayCategoryMinutes[c.id];
          const pct = Math.min(100, (min / (SLOT_COUNT * 30)) * 100);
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
  );

  const WrapUpBlock = (
    <div className="bg-white rounded-xl border border-gray-200 p-3 space-y-3">
      <div className="text-xs font-semibold text-gray-500">하루 마무리</div>
      <div className="flex items-center gap-2">
        <div className="text-xs text-gray-600 w-12">만족도</div>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} onClick={() => setSatisfaction(n === satisfaction ? 0 : n)}>
              <Star
                size={20}
                className={n <= satisfaction ? "text-yellow-400" : "text-gray-200"}
                fill={n <= satisfaction ? "#facc15" : "none"}
              />
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="text-xs text-gray-600 mb-1">후기</div>
        <textarea
          value={review}
          onChange={(e) => setReview(e.target.value)}
          rows={2}
          placeholder="오늘 하루 간단 소감"
          className="w-full text-sm border border-gray-200 rounded-lg px-2 py-1 outline-none resize-y"
        />
      </div>
      <div>
        <div className="text-xs text-gray-600 mb-1">배운 것</div>
        <textarea
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          rows={2}
          placeholder="오늘 배우거나 깨달은 점"
          className="w-full text-sm border border-gray-200 rounded-lg px-2 py-1 outline-none resize-y"
        />
      </div>
      <div>
        <div className="text-xs text-gray-600 mb-1">적용할 것</div>
        <textarea
          value={application}
          onChange={(e) => setApplication(e.target.value)}
          rows={2}
          placeholder="앞으로 어떻게 적용할지"
          className="w-full text-sm border border-gray-200 rounded-lg px-2 py-1 outline-none resize-y"
        />
      </div>
    </div>
  );

  const SlotsBlock = (
    <div className="bg-white rounded-xl border border-gray-200 md:overflow-y-auto md:flex-1 md:min-h-0">
      {loading ? (
        <div className="p-6 text-center text-sm text-gray-400">불러오는 중...</div>
      ) : (
        slots.map((slot, idx) => {
          const cat = CATEGORIES.find((c) => c.id === slot.category);
          const noteOpen = openNote === idx;
          const hasNote = slot.note && slot.note.trim().length > 0;
          return (
            <div
              key={idx}
              className="border-b border-gray-100 last:border-b-0"
              style={{ borderLeft: cat ? `3px solid ${cat.color}` : "3px solid transparent" }}
            >
              <div className="flex items-center gap-2 px-2 py-1">
                <div className="w-11 text-xs text-gray-400 shrink-0">{slotLabel(idx)}</div>
                <input
                  value={slot.activity}
                  onChange={(e) => updateSlot(idx, "activity", e.target.value)}
                  placeholder="활동"
                  className="flex-1 text-sm outline-none min-w-0 py-1"
                />
                <button
                  onClick={() => setOpenNote(noteOpen ? null : idx)}
                  className={`shrink-0 p-1 rounded ${hasNote ? "text-gray-700" : "text-gray-300"}`}
                  title="메모"
                >
                  <StickyNote size={14} />
                </button>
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
              {noteOpen && (
                <div className="px-2 pb-2 pl-14">
                  <textarea
                    value={slot.note}
                    onChange={(e) => updateSlot(idx, "note", e.target.value)}
                    placeholder="메모"
                    rows={3}
                    className="w-full text-xs border border-gray-200 rounded-lg px-2 py-1 outline-none resize-y"
                  />
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );

  return (
    <div className="min-h-screen md:h-screen flex flex-col bg-gray-50">
      <div className="w-full max-w-md md:max-w-5xl mx-auto px-3 pt-4 flex flex-col flex-1 md:min-h-0">
        {/* 헤더 */}
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-lg font-bold text-gray-800">Time Tracker</h1>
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

        {/* 날짜 네비 */}
        <div className="flex items-center justify-between bg-white rounded-xl border border-gray-200 px-3 py-2 mb-3">
          <button onClick={() => setCurrentDate((d) => addDays(d, -1))} className="p-1 text-gray-500">
            <ChevronLeft size={18} />
          </button>
          <div className="flex items-center gap-2 text-sm font-medium text-gray-800">
            <CalendarDays size={14} className="text-gray-400" />
            {dateStr} ({WEEKDAY_KR[currentDate.getDay()]})
          </div>
          <button onClick={() => setCurrentDate((d) => addDays(d, 1))} className="p-1 text-gray-500">
            <ChevronRight size={18} />
          </button>
        </div>
        {dateStr !== todayStr && (
          <button onClick={() => setCurrentDate(nowKST())} className="text-xs text-blue-600 mb-3 underline self-start">
            오늘로 이동
          </button>
        )}
        {saveError && (
          <div className="text-xs text-red-600 mb-2">저장에 실패했어요. 네트워크와 Supabase 설정을 확인해주세요.</div>
        )}

        {view === "day" ? (
          // md 이상: 2단. 왼쪽 고정, 오른쪽 슬롯 스크롤. 모바일: 세로 한 줄.
          <div className="flex flex-col md:flex-row md:gap-4 md:flex-1 md:min-h-0 md:overflow-hidden pb-3">
            {/* 왼쪽 열 (모바일에선 위쪽) */}
            <div className="md:w-1/2 md:overflow-y-auto md:min-h-0 space-y-3 mb-3 md:mb-0 shrink-0 md:shrink">
              {GoalsBlock}
              {HabitsBlock}
              {SummaryBlock}
              {/* 모바일에선 마무리 칸이 슬롯 아래로 가야 하므로 여기선 md 이상에서만 표시 */}
              <div className="hidden md:block">{WrapUpBlock}</div>
            </div>
            {/* 오른쪽 열 (슬롯) */}
            <div className="md:w-1/2 flex flex-col md:min-h-0 md:flex-1">
              {SlotsBlock}
              {/* 모바일 전용: 슬롯 아래 마무리 칸 */}
              <div className="md:hidden mt-3">{WrapUpBlock}</div>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 p-3 overflow-y-auto flex-1 min-h-0 mb-3">
            <div className="text-sm font-semibold text-gray-700 mb-3">{formatWeekRange(weekStart)} 주간 통계</div>
            {weekStatsLoading || !weekStats ? (
              <div className="text-center text-sm text-gray-400 py-6">불러오는 중...</div>
            ) : (
              <>
                <div className="text-xs text-gray-500 mb-3">
                  이번 주 기록된 시간: {(weekStats.totalTrackedMinutes / 60).toFixed(1)}h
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
