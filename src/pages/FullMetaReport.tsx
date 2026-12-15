import { useEffect, useRef, useState } from "react";
import { isValidApiDateRange, type ApiDateRange } from "@/lib/metaApi";
import "@/fullMetaReport.css";

export default function FullMetaReport({ apiBase, onQuery }: {
  apiBase: string;
  onQuery: (account: string, dates: ApiDateRange) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(560);
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (!frame.current || event.origin !== location.origin || event.source !== frame.current.contentWindow) return;
      const message = event.data;
      if (message?.type === "metrik-report-height" && Number.isFinite(message.height)) setHeight(Math.max(360, Math.ceil(message.height)));
      if (message?.type === "metrik-report-scroll" && Number.isFinite(message.top)) window.scrollBy({ top: frame.current.getBoundingClientRect().top + message.top - 12 });
      if (message?.type === "metrik-report-query" && /^act_\d+$/.test(message.account) && typeof message.since === "string" && typeof message.until === "string" && isValidApiDateRange(message)) {
        onQuery(message.account, { since: message.since, until: message.until });
      }
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [onQuery]);

  const params = new URLSearchParams({ api: apiBase });
  return <iframe ref={frame} className="metrik-full-report" src={`${import.meta.env.BASE_URL}relatorio/index.html?${params}`} title="Relatório de anúncios da Meta" style={{ height }} />;
}
