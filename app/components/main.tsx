"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import gsap from "gsap";

const TONES = ["dark", "funny", "sarcastic", "roast", "chaotic", "poetic"];

export default function Main() {
    const [city, setCity] = useState("");
    const [result, setResult] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [selectedTones, setSelectedTones] = useState<string[]>([]);

    const containerRef = useRef<HTMLDivElement>(null);
    const emojiRef = useRef<string>("");

    const toggleTone = (tone: string) => {
        setSelectedTones((prev) =>
            prev.includes(tone)
                ? prev.filter((t) => t !== tone)
                : [...prev, tone]
        );
    };

    const getWeather = async () => {
        if (!city.trim()) {
            setError("Please enter a city");
            return;
        }

        setLoading(true);
        setError("");
        setResult("");

        try {
            const toneQuery = selectedTones.length
                ? `&tones=${selectedTones.join(",")}`
                : "";

            const res = await fetch(`/api/weather?city=${city}${toneQuery}`);
            const data = await res.json();

            if (!res.ok) throw new Error(data.error);

            setResult(data.result);

            // 🎯 extract emoji from final line
            emojiRef.current = data.emoji || "✨";

        } catch (err: any) {
            setError(err.message || "Failed to fetch weather");
        } finally {
            setLoading(false);
        }
    };

    // 🌈 theme logic (unchanged)
    const theme = useMemo(() => {
        if (!result) return "default";

        const lower = result.toLowerCase();

        if (lower.includes("night")) return "night";
        if (lower.includes("rain")) return "rain";
        if (lower.includes("cloud")) return "cloudy";
        if (lower.includes("clear") || lower.includes("sun")) return "day";
        if (lower.includes("mist") || lower.includes("fog")) return "fog";

        return "default";
    }, [result]);

    const bgClass = useMemo(() => {
        switch (theme) {
            case "day":
                return "from-yellow-300 via-orange-300 to-amber-500";
            case "night":
                return "from-indigo-900 via-slate-900 to-black";
            case "rain":
                return "from-gray-600 via-slate-700 to-gray-900";
            case "cloudy":
                return "from-slate-400 via-slate-500 to-slate-700";
            case "fog":
                return "from-gray-300 via-gray-400 to-gray-500";
            default:
                return "from-slate-900 to-slate-800";
        }
    }, [theme]);

    // 🎯 GSAP CURSOR EMOJI ENGINE
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const spawnEmoji = (x: number, y: number) => {
            const el = document.createElement("div");

            el.innerText = emojiRef.current;

            el.style.position = "fixed";
            el.style.left = `${x}px`;
            el.style.top = `${y}px`;
            el.style.fontSize = "28px";
            el.style.pointerEvents = "none";
            el.style.zIndex = "9999";
            el.style.transform = "translate(-50%, -50%)";

            document.body.appendChild(el);

            gsap.fromTo(
                el,
                { scale: 0.5, opacity: 1 },
                {
                    y: -120,
                    x: (Math.random() - 0.5) * 120,
                    opacity: 0,
                    scale: 1.2,
                    duration: 1.1,
                    ease: "power3.out",
                    onComplete: () => el.remove()
                }
            );
        };

        const move = (e: MouseEvent) => {
            // throttle-ish behavior
            if (Math.random() > 0.35) return;

            spawnEmoji(e.clientX, e.clientY);
        };

        container.addEventListener("mousemove", move);

        return () => {
            container.removeEventListener("mousemove", move);
        };
    }, []);

    return (
        <main
            ref={containerRef}
            className={`min-h-screen flex items-center justify-center text-white px-4 transition-all duration-700 bg-gradient-to-br ${bgClass}`}
        >
            <div className="w-full max-w-md text-center space-y-6 backdrop-blur-md bg-black/30 p-6 rounded-2xl border border-white/10 shadow-xl">

                <h1 className="text-3xl font-bold tracking-tight">
                    🌦️ Weather Bard
                </h1>

                <div className="flex gap-2">
                    <input
                        type="text"
                        placeholder="Enter city..."
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && getWeather()}
                        className="flex-1 px-4 py-2 rounded-lg bg-black/40 text-white placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-yellow-300"
                    />

                    <button
                        onClick={getWeather}
                        disabled={loading}
                        className="px-4 py-2 rounded-lg bg-yellow-300 text-black font-semibold hover:bg-yellow-200 transition disabled:opacity-50"
                    >
                        {loading ? "Summoning..." : "Go"}
                    </button>
                </div>

                {/* Tone Selector */}
                <div className="flex flex-wrap gap-2 justify-center">
                    {TONES.map((tone) => {
                        const isActive = selectedTones.includes(tone);

                        return (
                            <button
                                key={tone}
                                onClick={() => toggleTone(tone)}
                                className={`px-3 py-1 rounded-full text-sm border transition
                  ${isActive
                                        ? "bg-yellow-300 text-black border-yellow-300"
                                        : "bg-black/40 border-white/20 hover:bg-white/10"
                                    }`}
                            >
                                {tone}
                            </button>
                        );
                    })}
                </div>

                {error && (
                    <p className="text-red-300 text-sm">⚠️ {error}</p>
                )}

                {result && (
                    <div className="bg-black/40 p-4 rounded-xl whitespace-pre-wrap border border-white/10">
                        {result}
                    </div>
                )}
            </div>
        </main>
    );
}