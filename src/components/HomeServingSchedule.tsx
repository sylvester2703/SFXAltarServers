"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

export interface HomeServiceItem {
  id: string;
  title: string;
  dateLabel: string;
  timeLabel: string;
  servers: string[];
}

export function HomeServingSchedule({ services }: { services: HomeServiceItem[] }) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="overflow-x-auto">
      <table className="editorial-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Mass (Click to view Altar Servers)</th>
          </tr>
        </thead>
        <tbody>
          {services.map((svc) => {
            const isOpen = openId === svc.id;
            return (
              <tr key={svc.id} className="align-top">
                <td className="whitespace-nowrap text-sm">{svc.dateLabel}</td>
                <td className="text-sm">
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : svc.id)}
                    aria-expanded={isOpen}
                    className="w-full text-left flex items-center justify-between gap-2 group"
                  >
                    <span>
                      <span className="font-medium text-charcoal group-hover:text-burgundy underline-offset-2 group-hover:underline">
                        {svc.title}
                      </span>{" "}
                      <span className="text-xs text-warmgrey">({svc.timeLabel})</span>
                    </span>
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4 text-burgundy shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-warmgrey shrink-0 group-hover:text-burgundy" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="mt-2 pl-3 border-l-2 border-burgundy bg-ivory/70 py-2 pr-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-burgundy mb-1">
                        Altar Servers Serving
                      </p>
                      {svc.servers.length > 0 ? (
                        <ul className="list-disc pl-4 space-y-0.5 text-sm text-charcoal">
                          {svc.servers.map((name, idx) => (
                            <li key={idx}>{name}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-warmgrey">To be assigned</p>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
