"use client";

import React, { useEffect, useState } from "react";
import { Save, CheckCircle2, Activity, AlertCircle, ExternalLink } from "lucide-react";
import { checkHealth } from "@/lib/api";
import {
  AI_PROVIDER_PRESETS,
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  type AIProviderId,
  type PaperTrailSettings,
} from "@/lib/settings";

export default function SettingsPage() {
  const [settings, setSettings] = useState<PaperTrailSettings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);
  const [health, setHealth] = useState<{
    status: string;
    openai_configured_on_server: boolean;
    default_model: string;
  } | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  useEffect(() => {
    setSettings(loadSettings());
    runHealthCheck();
  }, []);

  const runHealthCheck = async () => {
    setHealthError(null);
    try {
      const res = await checkHealth();
      setHealth(res);
    } catch (err) {
      setHealth(null);
      setHealthError(err instanceof Error ? err.message : "Unable to reach backend.");
    }
  };

  const handleProviderChange = (providerId: AIProviderId) => {
    const preset = AI_PROVIDER_PRESETS[providerId];
    setSettings({
      ...settings,
      aiProvider: providerId,
      openaiModel: preset.defaultModel,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveSettings(settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
    runHealthCheck();
  };

  const currentPreset = AI_PROVIDER_PRESETS[settings.aiProvider] || AI_PROVIDER_PRESETS.gemini;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Settings
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Choose a free AI provider (Google Gemini, Groq, OpenRouter, or local Ollama), configure your backend URL, and tune RapidFuzz thresholds.
        </p>
      </div>

      {/* Health Status */}
      <div className="rounded-2xl bg-white p-5 border border-slate-200/70 shadow-sm flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Activity
            className={`h-5 w-5 ${health ? "text-emerald-600" : "text-rose-500"}`}
          />
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Backend Connection:{" "}
              {health ? (
                <span className="text-emerald-700">Connected ({health.status})</span>
              ) : (
                <span className="text-rose-600">Disconnected</span>
              )}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {health
                ? `Server Key: ${
                    health.openai_configured_on_server ? "Configured" : "Not set in .env (provide below)"
                  } • Default Model: ${health.default_model}`
                : healthError}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={runHealthCheck}
          className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Test Connection
        </button>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white p-6 border border-slate-200/70 shadow-sm space-y-5"
      >
        <div>
          <label className="block text-sm font-semibold text-slate-900">
            AI Provider
          </label>
          <p className="text-xs text-slate-500 mb-2">
            Use a free tier provider instead of paid OpenAI.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(Object.values(AI_PROVIDER_PRESETS)).map((p) => {
              const active = settings.aiProvider === p.id;
              return (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => handleProviderChange(p.id)}
                  className={`flex items-center justify-between rounded-xl border p-3 text-left transition-all ${
                    active
                      ? "border-blue-500 bg-blue-50/70 text-blue-900 ring-1 ring-blue-500/30"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span className="text-xs font-semibold">{p.label}</span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                      p.id === "openai"
                        ? "bg-slate-100 text-slate-600"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {p.badge}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Provider Key */}
        <div>
          <div className="flex items-center justify-between">
            <label className="block text-sm font-semibold text-slate-900">
              {currentPreset.requiresKey
                ? `${currentPreset.label} API Key`
                : "API Key (Not Required for Local Ollama)"}
            </label>
            {currentPreset.keyUrl && (
              <a
                href={currentPreset.keyUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
              >
                Get free key <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5 mb-2">{currentPreset.hint}</p>
          <input
            type="password"
            disabled={!currentPreset.requiresKey}
            value={currentPreset.requiresKey ? settings.openaiApiKey : ""}
            onChange={(e) => setSettings({ ...settings, openaiApiKey: e.target.value })}
            placeholder={currentPreset.requiresKey ? "Paste your API key here..." : "Not needed for Ollama"}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
          />
        </div>

        {/* Model Selection */}
        <div>
          <label className="block text-sm font-semibold text-slate-900">
            Model
          </label>
          <select
            value={settings.openaiModel}
            onChange={(e) => setSettings({ ...settings, openaiModel: e.target.value })}
            className="mt-2 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm bg-white focus:border-blue-500 focus:outline-none"
          >
            {currentPreset.models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-900">
            Backend API URL
          </label>
          <p className="text-xs text-slate-500 mb-2">
            Local Flask URL (http://localhost:5000) or your deployed Render URL.
          </p>
          <input
            type="url"
            value={settings.apiUrl}
            onChange={(e) => setSettings({ ...settings, apiUrl: e.target.value })}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1.5">
              <span>Exact Match Threshold</span>
              <span>{settings.exactThreshold}%</span>
            </div>
            <input
              type="range"
              min={85}
              max={100}
              value={settings.exactThreshold}
              onChange={(e) =>
                setSettings({ ...settings, exactThreshold: Number(e.target.value) })
              }
              className="w-full accent-blue-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1.5">
              <span>Fuzzy Match Threshold</span>
              <span>{settings.matchThreshold}%</span>
            </div>
            <input
              type="range"
              min={60}
              max={94}
              value={settings.matchThreshold}
              onChange={(e) =>
                setSettings({ ...settings, matchThreshold: Number(e.target.value) })
              }
              className="w-full accent-violet-600"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          {saved ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Settings saved
            </span>
          ) : (
            <span className="text-xs text-slate-400 flex items-center gap-1">
              <AlertCircle className="h-3.5 w-3.5" />
              Saved locally in browser
            </span>
          )}

          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            <Save className="h-4 w-4" />
            Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}
