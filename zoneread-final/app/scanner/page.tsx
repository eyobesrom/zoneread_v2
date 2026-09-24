"use client";
import { useState, useEffect, useRef } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { STAGES, SCENARIOS, REPRESENTATION, STATES, detectFromContract } from "@/lib/situation";
import { saveDemoDeal } from "@/lib/demoDeals";
import { pushVersion } from "@/lib/dealDiff";
import { IconUpload, IconCheck, IconFlag, IconChevron } from "@/components/Icons";
import { ChatPanel } from "@/components/ChatPanel";
import { DisclosureExport } from "@/components/DisclosureExport";
import { Benchmark } from "@/components/Benchmark";

// STATES now comes from lib/situation (single source of truth for dropdown + auto-detect).

/* lane-audit:ignore-start
 QUOTED COUNTERPARTY LANGUAGE, not ZoneRead copy.
 This is the predatory sample contract the demo reads. It says "shall", "perpetual",
 "irrevocable" because that is what the other side writes; the whole point of the
 product is to show it. Auditing it as if ZoneRead wrote it is a category error, and
 it has been passing on luck rather than by design.

 Scope is deliberately tight: ONLY verbatim contract text lives in here. ZoneRead's
 own plain-English notes about these clauses stay outside and stay audited, those
 are the highest-UPL-risk copy in the product, and exempting them is the exact
 mistake this marker could invite. */
const SAMPLE = `NAME, IMAGE & LIKENESS MARKETING AGREEMENT

This Agreement is entered into between Apex Athlete Collective LLC ("Company") and the undersigned Athlete.

1. GRANT OF RIGHTS. Athlete grants Company the exclusive, worldwide, perpetual, and irrevocable right to use Athlete's name, image, likeness, voice, signature, and social media handles in any media now known or hereafter devised.
2. EXCLUSIVITY. Athlete shall not enter into any other endorsement, sponsorship, or NIL arrangement without Company's prior written consent.
3. COMPENSATION. Company shall pay Athlete $750 per campaign, payable within 90 days, less a twenty-five percent (25%) marketing fee. Payment is contingent on Athlete maintaining enrollment in Company's affiliated training program ($199/month).
4. TERM. The initial Term is twelve (12) months and automatically renews unless Athlete provides written notice 180 days prior.
5. PUBLICITY. Athlete shall not disclose the terms of this Agreement to any third party, including school administrators or athletic associations.
6. GOVERNING LAW. This agreement shall be governed by the laws of the State of Delaware.`;
/* lane-audit:ignore-end */

const SEV: Record<string, { label: string; bar: string; bg: string; text: string }> = {
  major: { label: "Major", bar: "#D64545", bg: "#FBEAEA", text: "#A32D2D" },
  review: { label: "Review", bar: "#E8A13B", bg: "#FBF1DC", text: "#854F0B" },
  watch: { label: "Watch", bar: "#94A3B8", bg: "#EDF1F6", text: "#44546A" },
};
const dot = (s: string) => (s === "concern" ? "#D64545" : s === "review" ? "#C77F1A" : "#1D9E75");

export default function Scanner() {
  const [contract, setContract] = useState("");
  const [fileData, setFileData] = useState<{
    media_type: string;
    data: string;
    name: string;
  } | null>(null);
  const [fileBusy, setFileBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState("Texas");
  const [age, setAge] = useState("17");
  const [stage, setStage] = useState("hs_senior");
  const [scenario, setScenario] = useState("first_offer");
  const [rep, setRep] = useState("none");
  const [detected, setDetected] = useState<string[]>([]);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [verifyNotes, setVerifyNotes] = useState<{ type: string; modelVal: string; msg: string }[]>(
    []
  );
  const [stageIdx, setStageIdx] = useState(0);

  // Auto-detect: read the pasted contract and pre-fill the situation. Heuristic, instant,
  // no model call. Only applies dimensions it actually finds, so manual choices survive.
  // Run the situation auto-detect over whatever contract text we have (pasted OR
  // extracted from an uploaded PDF). Only fills dimensions it actually finds, so
  // manual choices survive.
  const detectAndFill = (text: string) => {
    const d = detectFromContract(text);
    if (d.state) setState(d.state);
    if (d.stage) setStage(d.stage);
    if (d.scenario) setScenario(d.scenario);
    if (d.rep) setRep(d.rep);
    if (d.age) {
      setAge(d.age);
      setAgeConfirmed(false);
    }
    setDetected(d.found);
    if (d.found.length) setShowDetails(true);
  };
  const applyContract = (text: string) => {
    setContract(text);
    detectAndFill(text);
  };

  // Pull text out of an uploaded PDF (client-side, via pdf.js from CDN) purely so
  // auto-detect can read it. The scan itself still sends the PDF to the model's
  // vision, so this is additive, if extraction fails, the read is unaffected.
  const extractPdfText = async (base64: string): Promise<string> => {
    const w = window as any;
    if (!w.pdfjsLib) {
      await new Promise<void>((res, rej) => {
        const sc = document.createElement("script");
        sc.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
        sc.onload = () => res();
        sc.onerror = () => rej(new Error("pdfjs load failed"));
        document.head.appendChild(sc);
      });
      w.pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    }
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const pdf = await w.pdfjsLib.getDocument({ data: bytes }).promise;
    let text = "";
    const pages = Math.min(pdf.numPages, 15);
    for (let i = 1; i <= pages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      text += content.items.map((it: any) => it.str).join(" ") + "\n";
    }
    return text;
  };
  const [loading, setLoading] = useState(false);

  // A staged view of the read while it runs. The scan is a single call, so these are
  // timed rather than literal, but each stage names something the read actually
  // produces, so it reflects the work rather than inventing progress.
  const SCAN_STAGES = [
    "Reading the document",
    "Translating each clause into plain English",
    "Ranking what's flagged, and how serious",
    `Checking against ${state} rules`,
    "Pulling out deadlines and deliverables",
    "Putting your Deal File together",
  ];

  useEffect(() => {
    if (!loading) {
      setStageIdx(0);
      return;
    }
    const id = setInterval(() => {
      setStageIdx((i) => (i < SCAN_STAGES.length - 1 ? i + 1 : i));
    }, 2600);
    return () => clearInterval(id);
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [dealId, setDealId] = useState<string | null>(null);
  const [meta, setMeta] = useState<any>(null);
  const [pay, setPay] = useState<null | { price: "member" | "retail" }>(null);
  const [needAuth, setNeedAuth] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [preview, setPreview] = useState<any>(null);
  const [dealHash, setDealHash] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const [anonPreview, setAnonPreview] = useState(false);

  // A re-scan launched from the Deal File arrives as /scanner?deal=<id>.
  useEffect(() => {
    try {
      const d = new URLSearchParams(window.location.search).get("deal");
      if (d) setDealId(d);
    } catch {}
    // If an anonymous preview sent this person to signup, their pasted contract was
    // stashed so they don't have to find and paste it again. Restore and clear it.
    try {
      const raw = sessionStorage.getItem("zr_pending_scan");
      if (raw) {
        const p = JSON.parse(raw);
        if (p?.contract) setContract(p.contract);
        if (p?.state) setState(p.state);
        if (p?.age) setAge(p.age);
        sessionStorage.removeItem("zr_pending_scan");
      }
    } catch {}
  }, []);

  // Read a file the family sends. Images (phone photos) are downscaled so a big photo
  // stays under the request-size limit and reads fast; PDFs go straight to the model's
  // vision. Everything else routes the person to a photo or paste.
  const readAsBase64 = (f: File) =>
    new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result).split(",")[1] || "");
      r.onerror = () => rej(new Error("read failed"));
      r.readAsDataURL(f);
    });
  const downscaleToJpeg = (f: File) =>
    new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => {
        const img = new Image();
        img.onload = () => {
          const max = 1600;
          let { width, height } = img;
          if (Math.max(width, height) > max) {
            const s = max / Math.max(width, height);
            width = Math.round(width * s);
            height = Math.round(height * s);
          }
          const c = document.createElement("canvas");
          c.width = width;
          c.height = height;
          const ctx = c.getContext("2d");
          if (!ctx) return rej(new Error("no canvas"));
          ctx.drawImage(img, 0, 0, width, height);
          res(c.toDataURL("image/jpeg", 0.82).split(",")[1] || "");
        };
        img.onerror = () => rej(new Error("decode failed"));
        img.src = String(r.result);
      };
      r.onerror = () => rej(new Error("read failed"));
      r.readAsDataURL(f);
    });
  const handleFile = async (f: File | null | undefined) => {
    if (!f) return;
    setError("");
    setResult(null);
    setPreview(null);
    setFileBusy(true);
    try {
      if (f.type.startsWith("image/")) {
        const data = await downscaleToJpeg(f);
        setFileData({ media_type: "image/jpeg", data, name: f.name });
        setContract("");
      } else if (f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")) {
        const data = await readAsBase64(f);
        if (data.length > 5_500_000) {
          setFileData(null);
          setError(
            "That PDF is a little large to send. Try a clear photo of the pages, or paste the text."
          );
        } else {
          setFileData({ media_type: "application/pdf", data, name: f.name });
          setContract("");
          // Additive: extract text so auto-detect can pre-fill the situation. Failure is silent,
          // the scan still reads the PDF via vision regardless.
          try {
            const txt = await extractPdfText(data);
            if (txt.trim().length > 40) detectAndFill(txt);
          } catch {}
        }
      } else {
        setError(
          "Upload a PDF or a photo of the contract, or paste the text. (Word docs: export to PDF or paste the text.)"
        );
      }
    } catch {
      setError(
        "Couldn't read that file. If it's an iPhone photo, try taking a fresh screenshot of it, or paste the text."
      );
    }
    setFileBusy(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const scan = async (ov?: { age?: string; state?: string }) => {
    const ageV = ov?.age ?? age;
    const stateV = ov?.state ?? state;
    if (!contract.trim() && !fileData) {
      setError(
        "Paste the deal text or upload the contract first, we can't read what we can't see."
      );
      return;
    }
    // Minor-age gate: for anyone under 18, require an explicit confirmation before reading,
    // since a wrong age flips the entire legal framing of the read.
    if ((ageV === "15" || ageV === "16" || ageV === "17") && !ageConfirmed) {
      setShowDetails(true);
      setError(
        "The athlete is a minor, please confirm the age in Deal details before reading. It changes the entire read."
      );
      return;
    }
    setLoading(true);
    setError("");
    setResult(null);
    setSaved(false);
    setPay(null);
    setNeedAuth(false);
    setMeta(null);
    setPreview(null);
    setCanRetry(false);
    setAnonPreview(false);
    setVerifyNotes([]);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          contract,
          state: stateV,
          age: ageV,
          dealId,
          file: fileData,
          stage,
          scenario,
          rep,
        }),
      });
      const data = await res.json();
      if (data.hash) setDealHash(data.hash);
      if (data.preview) {
        setPreview(data.preview);
        setAnonPreview(!!data.anonymous);
      } else if (res.status === 402 && data.payment_required) {
        setPay({ price: data.price });
        setError(data.error);
      } else if (res.status === 401 && data.auth_required) {
        setNeedAuth(true);
        setError(data.error);
      } else if (data.error) {
        setError(data.error);
        if (
          res.status === 502 ||
          res.status === 504 ||
          /too long|unreadable|reach the scan/i.test(data.error)
        )
          setCanRetry(true);
      } else {
        setResult(data.result);
        setMeta({ hash: data.hash, contract_fp: data.contract_fp, paid: data.paid });
        // Cross-check the model's OWN extraction against the values this read used, and surface
        // any high-confidence disagreement so a bad pre-fill can't silently mislead.
        const det = data.result?.detected;
        const notes: { type: string; modelVal: string; msg: string }[] = [];
        if (det) {
          if (typeof det.athlete_age === "number" && det.athlete_age_confidence === "high") {
            const opt =
              det.athlete_age >= 25
                ? "25+"
                : det.athlete_age >= 15
                  ? String(det.athlete_age)
                  : "15";
            if (opt !== ageV)
              notes.push({
                type: "age",
                modelVal: opt,
                msg: `This read used age ${ageV}, but the contract reads like the athlete is ${det.athlete_age}.`,
              });
          }
          if (
            det.athlete_state &&
            det.governing_law_state &&
            stateV === det.governing_law_state &&
            det.athlete_state !== det.governing_law_state &&
            STATES.includes(det.athlete_state)
          ) {
            notes.push({
              type: "state",
              modelVal: det.athlete_state,
              msg: `This read used ${stateV}, the contract's governing-law state, often the company's rather than the athlete's. The athlete's state looks like ${det.athlete_state}.`,
            });
          }
        }
        setVerifyNotes(notes);
      }
    } catch (e: any) {
      setError(`Couldn't reach the scan service: ${e?.message || e}`);
      setCanRetry(true);
    }
    setLoading(false);
  };

  // SUBSCRIPTION-ONLY: unlocking the full read means starting a Deal File
  // subscription. There is no one-time scan product. See PRICING-DECISION.md.
  const buyScan = async () => {
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hash: dealHash }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      setError(data.error || "Payments aren't configured yet.");
    } catch (e: any) {
      setError(e?.message || "Something went wrong.");
    }
  };

  const save = async () => {
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      // Demo mode (no Supabase): persist to this device so the Deal File works with no backend.
      saveDemoDeal({
        verdict: result?.overall?.call || ", ",
        summary: result?.overall?.summary || "",
        state,
        age,
        result,
        created_at: new Date().toISOString(),
        paid: false,
      });
      setSaved(true);
      return;
    }
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) {
      window.location.href = "/login";
      return;
    }

    const hash = meta?.hash || null;
    const row = {
      user_id: u.user.id,
      verdict: result?.overall?.call || ", ",
      summary: result?.overall?.summary || "",
      state,
      age,
      result,
      contract_hash: hash,
      contract_fp: meta?.contract_fp || null,
      paid: !!meta?.paid,
    };

    // Same contract (or an explicit re-read of a saved deal) updates that deal instead of
    // creating a duplicate, and keeps the previous read so we can show what changed.
    let existingId: string | null = dealId || null;
    let prior: any = null;
    if (!existingId && hash) {
      const { data: found } = await supabase
        .from("deals")
        .select("id,result,versions")
        .eq("user_id", u.user.id)
        .eq("contract_hash", hash)
        .limit(1);
      if (found && found.length) {
        existingId = found[0].id;
        prior = found[0];
      }
    } else if (existingId) {
      const { data: found } = await supabase
        .from("deals")
        .select("id,result,versions")
        .eq("id", existingId)
        .limit(1);
      if (found && found.length) prior = found[0];
    }

    if (existingId) {
      await supabase
        .from("deals")
        .update({ ...row, versions: pushVersion(prior?.versions, prior?.result) })
        .eq("id", existingId);
    } else {
      await supabase.from("deals").insert(row);
    }
    setSaved(true);
  };

  const counts =
    result?.flags?.reduce(
      (a: any, f: any) => ({ ...a, [f.severity]: (a[f.severity] || 0) + 1 }),
      {}
    ) || {};

  return (
    <main className="max-w-3xl mx-auto px-5 pt-9 pb-20">
      <h1 className="font-display text-3xl font-bold tracking-tight mb-1">
        Read the deal. Start your Deal File.
      </h1>
      <p className="text-base text-muted mb-5">
        Upload a PDF or a photo of the contract, or paste the text. Every clause translated, every
        flag ranked, checked against your state.
      </p>

      <section className="bg-card border border-line rounded-2xl p-6">
        {/* Upload, the family sends a PDF or a phone photo; the model reads it directly. */}
        <div
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className="flex items-center gap-3.5 border border-dashed border-line rounded-xl bg-[#FBFCFE] px-4 py-3.5 mb-3.5 cursor-pointer"
        >
          <div
            className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 text-lg ${fileData ? "bg-teal text-white" : "bg-[#EDF1F6] text-muted"}`}
          >
            {fileData ? (
              <IconCheck width={18} height={18} />
            ) : (
              <IconUpload width={18} height={18} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-ink truncate">
              {fileBusy ? "Reading file…" : fileData ? fileData.name : "Upload a contract"}
            </div>
            <div className="text-xs text-muted">
              {fileData
                ? "Attached, ready to scan."
                : "PDF or a photo. Drag & drop, or click to choose."}
            </div>
          </div>
          {fileData && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setFileData(null);
              }}
              className="text-xs text-muted underline shrink-0"
            >
              remove
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,image/*"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </div>
        {!fileData && (
          <div className="text-xs font-semibold text-muted mb-1.5">Or paste the deal</div>
        )}
        {!fileData && (
          <textarea
            value={contract}
            onChange={(e) => applyContract(e.target.value)}
            rows={9}
            placeholder="Paste the full contract text here. The more you paste, the better the read."
            className="w-full p-3.5 rounded-xl border border-line bg-[#FBFCFE] text-base zr-read leading-relaxed resize-y"
          />
        )}
        {/* Optional details. Collapsed so the value path (paste → scan) leads. */}
        <div className="border border-line rounded-xl mt-3.5 overflow-hidden">
          <button
            onClick={() => setShowDetails((v) => !v)}
            aria-expanded={showDetails}
            className="w-full bg-[#FBFCFE] px-3.5 py-3 flex items-center justify-between gap-2.5 text-left min-h-[52px]"
          >
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-ink">Deal details</span>
              <span className="block text-xs text-muted mt-0.5 truncate">
                {state}&#8195;·&#8195;age {age}
              </span>
            </span>
            <span className="inline-flex items-center gap-2 shrink-0">
              <span className="text-xs text-muted">{showDetails ? "Done" : "Adjust"}</span>
              <IconChevron
                width={16}
                height={16}
                className={`text-muted transition-transform ${showDetails ? "rotate-180" : ""}`}
              />
            </span>
          </button>
          {showDetails && (
            <div className="px-3.5 pb-3.5 pt-1 border-t border-line">
              <p className="text-xs text-muted leading-relaxed mt-2.5 mb-3">
                These sharpen the read. Change anything that&apos;s off.
              </p>
              <div className="flex gap-3 flex-wrap mb-3">
                <label className="flex-1 min-w-[180px]">
                  <span className="block text-xs font-semibold text-muted mb-1.5">Stage</span>
                  <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm min-h-[44px]"
                  >
                    {Object.entries(STAGES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex-1 min-w-[180px]">
                  <span className="block text-xs font-semibold text-muted mb-1.5">Situation</span>
                  <select
                    value={scenario}
                    onChange={(e) => setScenario(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm min-h-[44px]"
                  >
                    {Object.entries(SCENARIOS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex-1 min-w-[180px]">
                  <span className="block text-xs font-semibold text-muted mb-1.5">
                    Representation
                  </span>
                  <select
                    value={rep}
                    onChange={(e) => setRep(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm min-h-[44px]"
                  >
                    {Object.entries(REPRESENTATION).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="flex gap-3 flex-wrap">
                <label className="flex-1 min-w-[180px]">
                  <span className="block text-xs font-semibold text-muted mb-1.5">State</span>
                  <select
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm min-h-[44px]"
                  >
                    {STATES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label className="w-[140px]">
                  <span className="block text-xs font-semibold text-muted mb-1.5">Athlete age</span>
                  <select
                    value={age}
                    onChange={(e) => {
                      setAge(e.target.value);
                      setAgeConfirmed(false);
                    }}
                    className="w-full px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm min-h-[44px]"
                  >
                    {["15", "16", "17", "18", "19", "20", "21", "22", "23", "24", "25+"].map(
                      (a) => (
                        <option key={a}>{a}</option>
                      )
                    )}
                  </select>
                </label>
              </div>
              {(age === "15" || age === "16" || age === "17") && (
                <label className="flex items-start gap-2.5 mt-3.5 rounded-xl border border-gold/50 bg-[#FBF3DD] px-3.5 py-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ageConfirmed}
                    onChange={(e) => setAgeConfirmed(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-navy shrink-0"
                  />
                  <span className="text-xs text-ink leading-relaxed">
                    The athlete is a minor.{" "}
                    <span className="font-semibold">Confirm the age above is correct</span>, it
                    changes the entire read, and a parent or guardian should be involved.
                  </span>
                </label>
              )}
            </div>
          )}
        </div>

        {detected.length > 0 && (
          <div className="flex items-start gap-2.5 mt-3 rounded-xl border border-gold/40 bg-[#FBF3DD] px-3.5 py-2.5">
            <IconFlag width={15} height={15} className="text-golddark mt-0.5 shrink-0" />
            <div className="text-xs text-ink leading-relaxed">
              <span className="font-semibold">
                Pre-filled from the contract, please confirm before reading:
              </span>{" "}
              {detected.join(" · ")}
              <span className="text-muted">
                {" "}
                These are best guesses, not certainties. Check them in Deal details.
              </span>
            </div>
          </div>
        )}

        <div className="flex gap-2.5 mt-4 flex-wrap">
          <button
            onClick={() => scan()}
            disabled={loading}
            className="bg-gold text-golddark rounded-full px-7 py-3 text-base font-bold"
          >
            {loading ? "Reading the deal…" : "Scan the deal"}
          </button>
          <button
            onClick={() => {
              applyContract(SAMPLE);
              setResult(null);
              setError("");
            }}
            className="border border-navy text-navy rounded-full px-5 py-2.5 text-sm font-semibold"
          >
            Try a sample deal
          </button>
        </div>
        {loading && (
          <div
            className="mt-4 rounded-xl border border-line bg-[#FBFCFE] px-4 py-3.5"
            role="status"
            aria-live="polite"
          >
            <div className="grid gap-2">
              {SCAN_STAGES.map((label, i) => {
                const done = i < stageIdx;
                const active = i === stageIdx;
                return (
                  <div key={label} className="flex items-center gap-2.5">
                    <span className="w-4 h-4 shrink-0 flex items-center justify-center">
                      {done ? (
                        <IconCheck width={14} height={14} className="text-teal" />
                      ) : active ? (
                        <span className="w-2.5 h-2.5 rounded-full bg-gold animate-pulse" />
                      ) : (
                        <span className="w-2.5 h-2.5 rounded-full border border-line" />
                      )}
                    </span>
                    <span
                      className={`text-sm leading-snug ${done ? "text-muted" : active ? "text-ink font-semibold" : "text-faint"}`}
                    >
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-faint mt-3">
              A full read usually takes a few moments. Long contracts take a little longer.
            </p>
          </div>
        )}
        {error && (
          <div className="mt-3.5 px-3.5 py-2.5 bg-[#FBEAEA] border border-[#F0C5C5] rounded-[10px] text-[#A32D2D] text-sm font-medium">
            {error}
          </div>
        )}
        {canRetry && !loading && (
          <button
            onClick={() => scan()}
            className="mt-2.5 border border-navy text-navy rounded-full px-5 py-2 text-sm font-semibold"
          >
            Try the read again
          </button>
        )}
        {pay && (
          <a
            href="/account"
            className="inline-block mt-3 bg-gold text-golddark rounded-full px-6 py-2.5 text-sm font-bold"
          >
            Subscribe to read the full deal
          </a>
        )}
        {needAuth && (
          <a
            href="/login"
            className="inline-block mt-3 border border-navy text-navy rounded-full px-5 py-2.5 text-sm font-semibold"
          >
            Sign in to scan
          </a>
        )}
        {dealId && !result && (
          <p className="mt-3 text-xs text-tealdark">
            Re-scanning a saved deal, paste the same (or revised) contract text. Re-scans of a deal
            you've already paid for are free.
          </p>
        )}
      </section>

      {/* Both paths, side by side, visible before a scan so someone who's already sold
 can subscribe here, without forcing a pay decision before they've seen value. */}
      {!preview && !result && (
        <section className="mt-7">
          <h2 className="font-display text-xl font-bold text-navy mb-1">
            Two ways to read this deal
          </h2>
          <p className="text-sm text-muted mb-4">
            The preview is free on every deal, always. The subscription is the full read plus
            everything after you sign.
          </p>
          <div
            className="grid gap-4"
            style={{ gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))" }}
          >
            <div className="bg-card border border-line rounded-2xl p-6">
              <div className="font-mono text-2xs text-faint font-semibold uppercase tracking-[0.12em] mb-2">
                Free preview
              </div>
              <div className="flex items-baseline gap-2 mb-3">
                <span className="font-display text-2xl font-bold text-navy">Free</span>
                <span className="text-sm text-muted">every deal, always</span>
              </div>
              <div className="grid gap-1.5">
                {[
                  "The overall read, in plain English",
                  "How many clauses are flagged, and how severe",
                  "The single most serious one",
                ].map((x) => (
                  <div key={x} className="flex gap-2.5 items-start">
                    <IconCheck width={13} height={13} className="text-teal mt-1 shrink-0" />
                    <span className="text-base text-ink leading-snug">{x}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-faint mt-3.5 leading-relaxed">
                That&apos;s what the scan above gives you, no account needed.
              </p>
            </div>

            <div className="bg-navy text-white border border-navy border-t-[3px] border-t-gold rounded-2xl p-6">
              <div className="flex justify-between items-start gap-3 mb-2">
                <div className="font-mono text-2xs text-[#8FA3BC] font-semibold uppercase tracking-[0.12em]">
                  The Deal File
                </div>
                <span className="bg-gold text-golddark rounded-full px-2.5 py-1 text-2xs font-bold shrink-0">
                  Recommended
                </span>
              </div>
              <div className="flex items-baseline gap-2 mb-3">
                <span className="font-display text-2xl font-bold">$50</span>
                <span className="text-sm text-[#8FA3BC]">per month</span>
              </div>
              <div className="grid gap-1.5">
                {[
                  "Every deadline and deliverable tracked, with reminders",
                  "Rule-change watch, and chat with your deals",
                  "Unlimited full reads \u2014 every clause in plain English",
                  "An eligibility check against your state's rules",
                ].map((x) => (
                  <div key={x} className="flex gap-2.5 items-start">
                    <IconCheck width={13} height={13} className="text-gold mt-1 shrink-0" />
                    <span className="text-base text-[#DCE6F2] leading-snug">{x}</span>
                  </div>
                ))}
              </div>
              <a
                href="/account"
                className="block text-center bg-gold text-golddark rounded-full py-3 text-base font-bold mt-4.5"
              >
                Start your Deal File
              </a>
              <p className="text-xs text-[#8FA3BC] mt-2.5 text-center">Cancel anytime.</p>
            </div>
          </div>
        </section>
      )}

      {preview && (
        <section className="mt-4.5 space-y-3.5">
          <div className="bg-navy rounded-2xl px-7 py-6 text-[#F4F7FB]">
            <div className="font-mono text-2xs text-[#8FA3BC] font-semibold uppercase tracking-[0.12em] mb-2">
              The read · free preview
            </div>
            <div className="font-display text-2xl font-bold tracking-tight leading-tight">
              {preview.overall?.call}
            </div>
            {preview.overall?.summary && (
              <p className="zr-read mt-3 text-lg text-[#C3D1E2] leading-relaxed max-w-xl">
                {preview.overall.summary}
              </p>
            )}
            <div className="flex gap-2 mt-4 flex-wrap">
              {(["major", "review", "watch"] as const).map((sv) =>
                preview.counts?.[sv] ? (
                  <span
                    key={sv}
                    className="bg-white/10 border border-white/20 rounded-full px-3.5 py-1.5 text-xs font-semibold"
                  >
                    <span
                      className="inline-block w-2 h-2 rounded-full mr-1.5"
                      style={{ background: SEV[sv].bar }}
                    />
                    {preview.counts[sv]} {SEV[sv].label.toLowerCase()}
                  </span>
                ) : null
              )}
            </div>
          </div>

          {preview.topFlag &&
            (() => {
              const sev = SEV[preview.topFlag.severity] || SEV.watch;
              return (
                <div
                  className="bg-card border border-line rounded-2xl px-5 py-4"
                  style={{ borderLeft: `4px solid ${sev.bar}` }}
                >
                  <div className="flex justify-between gap-2.5 flex-wrap items-center mb-1.5">
                    <span className="font-semibold text-base">{preview.topFlag.clause}</span>
                    <span
                      className="text-2xs font-bold px-3 py-1 rounded-full uppercase tracking-wide"
                      style={{ background: sev.bg, color: sev.text }}
                    >
                      {sev.label}
                    </span>
                  </div>
                  <p className="zr-read m-0 text-base leading-relaxed">{preview.topFlag.plain}</p>
                  {preview.topFlag.why && (
                    <p className="zr-read mt-2 text-base text-muted leading-relaxed">
                      <span className="font-bold text-navy">Why it matters:</span>{" "}
                      {preview.topFlag.why}
                    </p>
                  )}
                </div>
              );
            })()}

          <div className="bg-card border border-line rounded-2xl px-6 py-7 text-center relative overflow-hidden">
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "linear-gradient(180deg, rgba(246,248,251,0) 0%, rgba(246,248,251,0.75) 78%)",
              }}
            />
            <div className="relative">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                className="mx-auto mb-2.5"
                aria-hidden="true"
              >
                <rect x="4" y="10" width="16" height="10" rx="2" stroke="#14263F" strokeWidth="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="#14263F" strokeWidth="2" />
              </svg>
              <div className="font-display text-xl font-bold text-navy mb-1.5">
                {preview.hidden?.flags > 0
                  ? `+${preview.hidden.flags} more flag${preview.hidden.flags === 1 ? "" : "s"} on this deal`
                  : "Your full read is ready"}
              </div>
              <p className="zr-read text-base text-muted leading-relaxed max-w-md mx-auto mb-4">
                Unlock every flag with the plain-English read, your eligibility check
                {preview.hidden?.deliverables
                  ? `, all ${preview.hidden.deliverables} deliverables on a compliance calendar`
                  : ""}
                , a disclosure-ready summary, and your saved Deal File.
              </p>
              {anonPreview ? (
                <>
                  <a
                    href="/signup?next=/scanner"
                    onClick={() => {
                      try {
                        sessionStorage.setItem(
                          "zr_pending_scan",
                          JSON.stringify({ contract, state, age })
                        );
                      } catch {}
                    }}
                    className="inline-block bg-gold text-golddark rounded-lg px-7 py-3.5 text-base font-bold"
                  >
                    Create a free account to continue
                  </a>
                  <p className="text-xs text-faint mt-3 leading-relaxed">
                    Free to create. The full read comes with a Deal File subscription.
                  </p>
                </>
              ) : (
                <>
                  <a
                    href="/account"
                    className="inline-block bg-gold text-golddark rounded-lg px-7 py-3.5 text-base font-bold"
                  >
                    Subscribe to unlock the full read
                  </a>
                  <p className="text-xs text-faint mt-3 leading-relaxed">
                    Unlimited full reads and your Deal File, one subscription. Free preview on every
                    deal.
                  </p>
                </>
              )}
              {error && (
                <div className="mt-3.5 px-3.5 py-2.5 bg-[#FBEAEA] border border-[#F0C5C5] rounded-[10px] text-[#A32D2D] text-sm font-medium inline-block">
                  {error}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {verifyNotes.length > 0 && (
        <div className="mt-4 rounded-xl border border-gold/50 bg-[#FBF3DD] px-4 py-3.5">
          <div className="text-sm font-semibold text-golddark mb-1.5">
            Worth double-checking before you rely on this read
          </div>
          {verifyNotes.map((n, i) => (
            <div key={i} className="flex items-start justify-between gap-3 py-1.5">
              <span className="text-xs text-ink leading-relaxed">{n.msg}</span>
              <button
                onClick={() => {
                  if (n.type === "age") {
                    setAge(n.modelVal);
                    setAgeConfirmed(true);
                    scan({ age: n.modelVal });
                  } else if (n.type === "state") {
                    setState(n.modelVal);
                    scan({ state: n.modelVal });
                  }
                }}
                className="shrink-0 text-xs font-semibold text-navy border border-navy rounded-full px-3 py-1.5"
              >
                Re-read as {n.modelVal}
              </button>
            </div>
          ))}
        </div>
      )}

      {result && (
        <section className="mt-4.5 space-y-3.5">
          <div className="bg-navy rounded-2xl px-6 py-6 text-[#F4F7FB]">
            <div className="font-mono text-2xs text-gold font-bold uppercase tracking-wider mb-1.5">
              The read
            </div>
            <div className="font-display text-2xl font-bold tracking-tight">
              {result.overall?.call}
            </div>
            {result.overall?.summary && (
              <p className="mt-2.5 text-base text-[#C3D1E2] leading-relaxed max-w-xl">
                {result.overall.summary}
              </p>
            )}
            <div className="flex gap-2 mt-4 flex-wrap">
              {["major", "review", "watch"].map((s) =>
                counts[s] ? (
                  <span
                    key={s}
                    className="bg-white/10 border border-white/20 rounded-full px-3.5 py-1.5 text-xs font-semibold"
                  >
                    <span
                      className="inline-block w-2 h-2 rounded-full mr-1.5"
                      style={{ background: SEV[s].bar }}
                    />
                    {counts[s]} {SEV[s].label.toLowerCase()}
                  </span>
                ) : null
              )}
            </div>
          </div>

          {Array.isArray(result.eligibility) && result.eligibility.length > 0 && (
            <div className="bg-card border border-line rounded-2xl px-6 py-5">
              <div className="text-xs font-bold text-muted uppercase tracking-wider mb-3">
                Eligibility check, {state}
              </div>
              {result.eligibility.map((e: any, i: number) => (
                <div
                  key={i}
                  className={`flex gap-3 items-start py-2.5 ${i ? "border-t border-line" : ""}`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                    style={{ background: dot(e.status) }}
                  />
                  <div className="text-sm leading-relaxed">
                    <span className="font-semibold">{e.rule}</span>
                    <span
                      className="font-semibold text-2xs uppercase tracking-wide ml-2"
                      style={{ color: dot(e.status) }}
                    >
                      {e.status}
                    </span>
                    <div className="text-muted mt-0.5">{e.note}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {Array.isArray(result.flags) &&
            result.flags.map((f: any, i: number) => {
              const sev = SEV[f.severity] || SEV.watch;
              return (
                <div
                  key={i}
                  className="bg-card border border-line rounded-2xl px-5 py-4"
                  style={{ borderLeft: `4px solid ${sev.bar}` }}
                >
                  <div className="flex justify-between gap-2.5 flex-wrap items-center mb-1.5">
                    <span className="font-semibold text-base">{f.clause}</span>
                    <span
                      className="text-2xs font-bold px-3 py-1 rounded-full uppercase tracking-wide"
                      style={{ background: sev.bg, color: sev.text }}
                    >
                      {sev.label}
                    </span>
                  </div>
                  <p className="m-0 text-sm leading-relaxed">{f.plain}</p>
                  {f.why && (
                    <p className="mt-2 text-sm text-muted leading-relaxed">
                      <span className="font-bold text-navy">Why it matters:</span> {f.why}
                    </p>
                  )}
                </div>
              );
            })}

          <div className="bg-card border border-line rounded-2xl px-6 py-5">
            {result.fair_value && (
              <div className="mb-4">
                <div className="text-xs font-bold text-muted uppercase tracking-wider mb-2">
                  Is the money right?
                </div>
                <p className="m-0 text-sm leading-relaxed">{result.fair_value}</p>
              </div>
            )}
            {Array.isArray(result.understand) && result.understand.length > 0 && (
              <div>
                <div className="text-xs font-bold text-muted uppercase tracking-wider mb-2.5">
                  Make sure you understand
                </div>
                {result.understand.map((q: string, i: number) => (
                  <div key={i} className="flex gap-3 py-1.5 text-sm leading-relaxed items-start">
                    <span className="bg-navy text-gold rounded-lg text-2xs font-bold min-w-[22px] h-[22px] flex items-center justify-center mt-0.5 shrink-0">
                      {i + 1}
                    </span>
                    <span>{q}</span>
                  </div>
                ))}
              </div>
            )}
            {result.next && (
              <div className="mt-4 bg-[#F1F8F7] border border-teal/30 rounded-xl px-4 py-3 text-sm text-ink">
                <span className="font-mono text-2xs text-tealdark font-semibold block mb-1">
                  WHERE TO GO FROM HERE
                </span>
                {result.next}
              </div>
            )}
          </div>

          {/* Sits directly under "Is the money right?" because it answers the same
 question with data instead of prose. Renders nothing until the corpus for
 this cohort clears MIN_SAMPLE, silence beats a median off four deals. */}
          <Benchmark
            sport={meta?.sport ?? null}
            level={meta?.level ?? null}
            state={state}
            dealType={result?.deal_type ?? null}
          />

          <div className="bg-card border border-line rounded-2xl px-5 py-4 flex justify-between items-center gap-3 flex-wrap">
            <span className="text-sm text-muted">
              {saved
                ? "Saved to your Deal File."
                : "Keep this read on file, and share it with an attorney if you choose to."}
            </span>
            <button
              onClick={save}
              className="border border-navy text-navy rounded-full px-4.5 py-2.5 text-sm font-semibold"
            >
              Save to Deal File
            </button>
          </div>

          <DisclosureExport deal={result} state={state} />

          <ChatPanel
            deal={result}
            contract={contract}
            contractHash={meta?.hash || dealHash || undefined}
          />

          <p className="text-xs text-faint leading-relaxed px-1">
            ZoneRead is educational, it spots common patterns and explains, in plain English, what a
            contract says. It is not legal advice, and no scan replaces a licensed attorney reading
            the deal before signing. ZoneRead does not send this deal to an attorney, referrals
            happen only if you ask for one. If you request a referral, that attorney&apos;s fees are
            set and billed by them and are not included in your subscription; ZoneRead&apos;s role
            ends at the introduction.
          </p>
        </section>
      )}
    </main>
  );
}
