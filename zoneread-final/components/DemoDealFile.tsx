"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { SavedDeal } from "@/components/SavedDeal";
import { listDemoDeals, deleteDemoDeal, type DemoDeal } from "@/lib/demoDeals";

export function DemoDealFile() {
  const [deals, setDeals] = useState<DemoDeal[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setDeals(listDemoDeals());
    setReady(true);
  }, []);

  const remove = (id: string) => {
    deleteDemoDeal(id);
    setDeals(listDemoDeals());
  };

  if (!ready) return null;

  return (
    <div>
      <div className="bg-[#EAF4F2] border border-teal/30 rounded-xl px-4 py-3 text-xs text-tealdark leading-relaxed mb-5">
        These reads are saved on this device. To keep a Deal File that follows you across devices,
        connect Supabase in Settings: everything here carries over.
      </div>

      {deals.length === 0 ? (
        <div className="bg-card border border-line rounded-2xl p-6 text-center">
          <p className="text-base text-muted mb-4">No saved reads yet.</p>
          <Link
            href="/scanner"
            className="inline-block bg-gold text-golddark rounded-full px-6 py-3 text-sm font-bold"
          >
            Read a deal
          </Link>
          <p className="text-xs text-muted mt-3">
            After a read, tap <span className="font-semibold">Save to Deal File</span> and it
            appears here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {deals.map((d) => (
            <div key={d.id} className="relative">
              <SavedDeal deal={d} unlocked />
              <button
                onClick={() => remove(d.id)}
                className="absolute top-4 right-4 text-xs text-muted underline"
                aria-label="Remove from Deal File"
              >
                remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
