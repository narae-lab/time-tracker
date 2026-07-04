import React, { useState, useEffect } from "react";
import { supabase } from "./supabaseClient";
import Login from "./Login";
import TimeTracker from "./TimeTracker";

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-gray-400">
        불러오는 중...
      </div>
    );
  }

  if (!session) {
    return <Login />;
  }

  return (
    <div>
      <div className="max-w-md mx-auto px-3 pt-2 flex justify-end">
        <button
          onClick={() => supabase.auth.signOut()}
          className="text-xs text-gray-400 underline"
        >
          로그아웃 ({session.user.email})
        </button>
      </div>
      <TimeTracker userId={session.user.id} />
    </div>
  );
}
