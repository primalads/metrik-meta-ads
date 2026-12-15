import { useEffect, useRef, useState } from "react";
import "@/fullMetaReport.css";

export default function FullMetaReport({ page, onPage, onAccount }: {
  page: "overview" | "sales";
  onPage: (page: "overview" | "detail" | "sales" | "distribution") => void;
  onAccount: (account: string) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(560);
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (!frame.current || event.origin !== location.origin || event.source !== frame.current.contentWindow) return;
      const message = event.data;
      if (message?.type === "metrik-report-height" && Number.isFinite(message.height)) setHeight(Math.max(360, Math.ceil(message.height)));
      if (message?.type === "metrik-report-page" && (message.page === "overview" || message.page === "detail" || message.page === "sales" || message.page === "distribution")) onPage(message.page);
      if (message?.type === "metrik-report-account" && /^act_\d+$/.test(message.account)) onAccount(message.account);
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [onPage, onAccount]);

  return <iframe ref={frame} className="metrik-full-report" src={`${import.meta.env.BASE_URL}relatorio/index.html?v=3-vendas-site&mode=${page}`} title="Relatório de anúncios da Meta" style={{ height }} />;
}
