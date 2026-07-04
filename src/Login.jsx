import React, { useState } from "react";
import { supabase } from "./supabaseClient";

export default function Login() {
  const [error, setError] = useState("");

  const handleGoogleLogin = async () => {
    setError("");
    const redirectTo = window.location.origin + import.meta.env.BASE_URL;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (error) setError(error.message);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white rounded-xl border border-gray-200 p-8 text-center max-w-sm w-full mx-4">
        <h1 className="text-lg font-bold text-gray-800 mb-2">타임트래커</h1>
        <p className="text-sm text-gray-500 mb-6">
          구글 계정으로 로그인하면 기록이 기기 간에 동기화됩니다.
        </p>
        <button
          onClick={handleGoogleLogin}
          className="w-full bg-gray-800 text-white rounded-lg py-2 text-sm font-medium"
        >
          Google로 로그인
        </button>
        {error && <div className="text-xs text-red-600 mt-3">{error}</div>}
      </div>
    </div>
  );
}
